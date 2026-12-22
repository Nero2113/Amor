import "server-only";
import type { MatchPhoto } from "@/lib/matches/data";
import type { SafetyFlag } from "@/lib/safety/patterns";
import type { createServerClient } from "@/lib/supabase/server";
import { openers } from "./openers";
import type { ChatMessage, ChatPerson, ChatSummary } from "./types";
import { MESSAGE_COLUMNS, toMessage, type MessageRow } from "./rows";

type Client = Awaited<ReturnType<typeof createServerClient>>;

export { MESSAGE_COLUMNS, toMessage, type MessageRow } from "./rows";

/** 1-hour links for voice notes in these rows (path → url). */
export async function signVoice(supabase: Client, rows: MessageRow[]) {
  const paths = rows.flatMap((r) => (r.voice_path ? [r.voice_path] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("chat-voice").createSignedUrls(paths, 60 * 60);
    for (const s of data ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  return links;
}

/** 1-hour links for chat photos and videos in these rows (path → url). */
export async function signMedia(supabase: Client, rows: MessageRow[]) {
  const paths = rows.flatMap((r) => (r.media_path ? [r.media_path] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("chat-media").createSignedUrls(paths, 60 * 60);
    for (const s of data ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }
  return links;
}

/** Rows as the viewer sees them, with links for their voice notes, photos and videos. */
export async function toMessages(supabase: Client, rows: MessageRow[], me: string) {
  const [voice, media] = await Promise.all([signVoice(supabase, rows), signMedia(supabase, rows)]);
  return rows.map((r) =>
    toMessage(r, me, {
      ...(r.voice_path && voice.get(r.voice_path) ? { voice: voice.get(r.voice_path) } : {}),
      ...(r.media_path && media.get(r.media_path) ? { media: media.get(r.media_path) } : {}),
    }),
  );
}

/** Main photos (1-hour links) for these people. */
async function mainPhotos(supabase: Client, ids: string[]) {
  const photos = new Map<string, MatchPhoto>();
  if (!ids.length) return photos;
  const { data } = await supabase
    .from("photos")
    .select("user_id, storage_path, width, height, crop_x, crop_y, crop_zoom")
    .in("user_id", ids)
    .eq("position", 1);
  const rows = data ?? [];
  if (!rows.length) return photos;
  const { data: signed } = await supabase.storage.from("photos").createSignedUrls(
    rows.map((r) => r.storage_path),
    60 * 60,
  );
  const links = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  for (const r of rows) {
    const url = links.get(r.storage_path);
    if (url)
      photos.set(r.user_id, {
        url,
        width: r.width ?? 1600,
        height: r.height ?? 2000,
        crop: {
          x: Number(r.crop_x ?? 0.5),
          y: Number(r.crop_y ?? 0.35),
          zoom: Number(r.crop_zoom ?? 1),
        },
      });
  }
  return photos;
}

type ChatRow = {
  match_id: string;
  person_id: string | null;
  first_name: string | null;
  last_kind: ChatMessage["kind"] | null;
  last_body: string | null;
  last_deleted: boolean | null;
  last_at: string;
  expires_at: string | null;
  deleted: boolean;
};

/** The Chats tab: live chats, newest activity first. */
export async function loadChats(supabase: Client): Promise<ChatSummary[]> {
  const { data, error } = await supabase.rpc("my_chats");
  if (error) throw new Error(`chats: could not load (${error.code})`);
  const rows = (data ?? []) as ChatRow[];
  const photos = await mainPhotos(
    supabase,
    rows.flatMap((r) => (r.person_id ? [r.person_id] : [])),
  );
  return rows.map((r) => ({
    matchId: r.match_id,
    person: {
      id: r.person_id,
      name: r.deleted ? "" : (r.first_name ?? ""),
      deleted: r.deleted,
      ...(r.person_id && photos.get(r.person_id) ? { photo: photos.get(r.person_id) } : {}),
    },
    ...(r.last_kind
      ? {
          last: {
            kind: r.last_kind,
            ...(r.last_body ? { body: r.last_body } : {}),
            ...(r.last_deleted ? { deleted: true } : {}),
          },
        }
      : {}),
    lastAt: r.last_at,
    expiresAt: r.expires_at,
  }));
}

/** One chat: the other person and the latest 50 messages (oldest first). Null if not visible. */
export async function loadThread(
  supabase: Client,
  me: string,
  matchId: string,
): Promise<{ person: ChatPerson; expiresAt: string | null; messages: ChatMessage[] } | null> {
  const { data: chats, error } = await supabase.rpc("my_chats");
  if (error) throw new Error(`chats: could not load (${error.code})`);
  const chat = ((chats ?? []) as ChatRow[]).find((c) => c.match_id === matchId);
  if (!chat) return null;
  const { data: rows, error: msgError } = await supabase
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("match_id", matchId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (msgError) throw new Error(`chats: could not load messages (${msgError.code})`);
  const list = ((rows ?? []) as MessageRow[]).reverse();
  const [messages, photos] = await Promise.all([
    toMessages(supabase, list, me),
    mainPhotos(supabase, chat.person_id ? [chat.person_id] : []),
  ]);
  return {
    person: {
      id: chat.person_id,
      name: chat.deleted ? "" : (chat.first_name ?? ""),
      deleted: chat.deleted,
      ...(chat.person_id && photos.get(chat.person_id)
        ? { photo: photos.get(chat.person_id) }
        : {}),
    },
    expiresAt: chat.expires_at,
    messages,
  };
}

/** Suggested openers for an empty chat, from what the other person shared. */
export async function loadIdeas(supabase: Client, me: string, personId: string): Promise<string[]> {
  const { loadScrapbook } = await import("@/lib/profile/data");
  const [them, { data: areas }] = await Promise.all([
    loadScrapbook(supabase, personId),
    supabase.from("profiles").select("id, area_id, areas(name)").in("id", [me, personId]),
  ]);
  if (!them?.name) return [];
  type Row = { id: string; area_id: number | null; areas: { name: string } | null };
  const rows = (areas ?? []) as unknown as Row[];
  const mine = rows.find((r) => r.id === me);
  const theirs = rows.find((r) => r.id === personId);
  return openers({
    name: them.name,
    area: theirs?.areas?.name,
    sameArea: !!mine?.area_id && mine.area_id === theirs?.area_id,
    hasVoice: !!them.voiceUrl,
    prompts: them.prompts ?? [],
  });
}

export type Reaction = { messageId: string; emoji: string; mine: boolean };
export type Ticks = { deliveredUpTo: string | null; readUpTo: string | null };

/** A chat's reactions, and how far the other person has received and read it (for ticks). */
export async function loadChatExtras(
  supabase: Client,
  matchId: string,
  me: string,
): Promise<{ reactions: Reaction[]; theirs: Ticks }> {
  const [{ data: reacts }, { data: reads }] = await Promise.all([
    supabase.from("message_reactions").select("message_id, user_id, emoji").eq("match_id", matchId),
    supabase
      .from("chat_reads")
      .select("user_id, delivered_up_to, read_up_to")
      .eq("match_id", matchId),
  ]);
  const other = (reads ?? []).find((r) => r.user_id !== me);
  return {
    reactions: (reacts ?? []).map((r) => ({
      messageId: r.message_id as string,
      emoji: r.emoji as string,
      mine: r.user_id === me,
    })),
    theirs: {
      deliveredUpTo: (other?.delivered_up_to as string | null) ?? null,
      readUpTo: (other?.read_up_to as string | null) ?? null,
    },
  };
}

/** The other person's prompts (as shown on their profile), to reply to one in the chat. */
export async function loadTheirPrompts(
  supabase: Client,
  personId: string,
): Promise<{ question: string; answer: string }[]> {
  const { data } = await supabase
    .from("prompt_answers")
    .select("position, answer, prompts(text)")
    .eq("user_id", personId)
    .order("position");
  return (data ?? []).flatMap((a) => {
    const question = (a.prompts as unknown as { text: string } | null)?.text;
    return question ? [{ question, answer: a.answer as string }] : [];
  });
}
