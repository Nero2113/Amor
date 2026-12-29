"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { safetyFlags } from "@/lib/safety/patterns";
import { createAdminClient } from "@/lib/supabase/admin";
import { CHAT_VOICE_LIMITS, checkVoice, VoiceError } from "@/lib/voice/check";
import { createServerClient } from "@/lib/supabase/server";
import { MESSAGE_COLUMNS, signVoice, toMessage, toMessages, type MessageRow } from "./data";
import { MAX_MESSAGE, type ChatMessage } from "./types";
import { CHAT_VIDEO_SECONDS, isChatIncoming, mediaBucket } from "./media";
import { PhotoError, processPhoto } from "@/lib/photos/process";
import { cleanVideo, inspectVideo, MAX_VIDEO_BYTES, VideoError } from "@/lib/photos/video";

const C = app.chats;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fchats");
  return { supabase, uid };
}

/** Buzz the other person about a new message, unless they're looking at this chat. */
async function tellOther(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  me: string,
  matchId: string,
  preview: string,
) {
  try {
    const [{ data: m }, { data: p }] = await Promise.all([
      admin.from("matches").select("user_a, user_b").eq("id", matchId).maybeSingle(),
      admin.from("profiles").select("first_name").eq("id", me).maybeSingle(),
    ]);
    const other = m ? (m.user_a === me ? m.user_b : m.user_a) : null;
    if (!other) return;
    const { data: viewing } = await admin.rpc("is_viewing_chat", {
      p_user: other,
      p_match: matchId,
    });
    if (viewing) return;
    await notify(other, "message", {
      title: app.push.message.title.replace("{name}", p?.first_name ?? "Amor"),
      body: preview,
      url: `/chats/${matchId}`,
    });
  } catch (e) {
    console.error(`chats: push not sent (${(e as Error).message})`);
  }
}

/** Send a text message. The safety rules run here; the database checks the match is live. */
export async function sendText(
  matchId: string,
  body: string,
  replyTo?: string,
  quote?: { question: string; answer: string },
): Promise<{ message?: ChatMessage; error?: string }> {
  const text = body.trim();
  if (!UUID.test(matchId)) return { error: C.gone };
  if (!text) return { error: C.sendFailed };
  if (text.length > MAX_MESSAGE) return { error: C.tooLong };
  const { uid } = await member();
  const admin = createAdminClient();
  if (!admin) {
    console.error("chats: SUPABASE_SERVICE_ROLE_KEY is not set");
    return { error: C.sendFailed };
  }
  // The sender is always the signed-in member (from their session), never from the request.
  const { data, error } = await admin.rpc("send_message", {
    p_sender: uid,
    p_match: matchId,
    p_kind: "text",
    p_body: text,
    p_voice_path: null,
    p_voice_seconds: null,
    p_flags: safetyFlags(text),
    p_reply_to: replyTo && UUID.test(replyTo) ? replyTo : null,
    // The database checks this really is one of the other person's prompts.
    p_quote_question: quote?.question.slice(0, 120) ?? null,
    p_quote_answer: quote?.answer.slice(0, 300) ?? null,
  });
  if (error) {
    if (error.code === "P0002") return { error: C.gone };
    if (error.code === "P0001") return { error: C.slowDown };
    console.error(`chats: message not sent (${error.code})`);
    return { error: C.sendFailed };
  }
  await tellOther(admin, uid, matchId, text.length > 80 ? `${text.slice(0, 79)}…` : text);
  return { message: toMessage(data as MessageRow, uid) };
}

/** Messages after `after` (live updates ring the bell; this fetches what arrived). */
export async function newerThan(matchId: string, after: string): Promise<ChatMessage[]> {
  if (!UUID.test(matchId) || Number.isNaN(Date.parse(after))) return [];
  const { supabase, uid } = await member();
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("match_id", matchId)
    .gt("created_at", after)
    .order("created_at")
    .limit(100);
  if (error) return [];
  return toMessages(supabase, (data ?? []) as MessageRow[], uid);
}

/** Send a voice note (up to 60 seconds): checked, then uploaded by the server, then sent. */
export async function sendVoice(
  form: FormData,
): Promise<{ message?: ChatMessage; error?: string }> {
  const matchId = String(form.get("match") ?? "");
  const file = form.get("voice");
  if (!UUID.test(matchId)) return { error: C.gone };
  if (!(file instanceof File)) return { error: C.voiceFailed };
  const { supabase, uid } = await member();
  const data = Buffer.from(await file.arrayBuffer());
  let clip;
  try {
    clip = checkVoice(data, Number(form.get("seconds")), CHAT_VOICE_LIMITS);
  } catch (e) {
    if (e instanceof VoiceError) return { error: e.message };
    throw e;
  }
  const admin = createAdminClient();
  if (!admin) {
    console.error("chats: SUPABASE_SERVICE_ROLE_KEY is not set");
    return { error: C.voiceFailed };
  }
  // Only upload into a chat this member can actually use.
  const { data: allowed } = await admin.rpc("chat_visible", { p_match: matchId, viewer: uid });
  if (!allowed) return { error: C.gone };
  const path = `${matchId}/${randomUUID()}.${clip.extension}`;
  const up = await admin.storage
    .from("chat-voice")
    .upload(path, data, { contentType: clip.contentType });
  if (up.error) {
    console.error(`chats: voice upload failed (${up.error.message})`);
    return { error: C.voiceFailed };
  }
  const { data: row, error } = await admin.rpc("send_message", {
    p_sender: uid,
    p_match: matchId,
    p_kind: "voice",
    p_body: null,
    p_voice_path: path,
    p_voice_seconds: Math.max(1, Math.round(clip.durationS)),
    p_flags: [],
  });
  if (error) {
    await admin.storage.from("chat-voice").remove([path]); // not sent: don't keep the file
    if (error.code === "P0002") return { error: C.gone };
    if (error.code === "P0001") return { error: C.slowDown };
    console.error(`chats: voice note not sent (${error.code})`);
    return { error: C.voiceFailed };
  }
  await tellOther(admin, uid, matchId, app.push.message.voice);
  const links = await signVoice(supabase, [row as MessageRow]);
  return { message: toMessage(row as MessageRow, uid, { voice: links.get(path) }) };
}

type Sent = { message?: ChatMessage; error?: string };
const reply = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);

/** Store a cleaned chat file, send the message, buzz the other person. Removes the file if not sent. */
async function sendMedia(
  uid: string,
  matchId: string,
  file: { data: Uint8Array | Buffer; contentType: string; ext: string },
  fields: {
    kind: "photo" | "video";
    width: number;
    height: number;
    seconds?: number;
    caption?: string;
    replyTo: string | null;
  },
  failed: string,
): Promise<Sent> {
  const admin = createAdminClient();
  if (!admin) {
    console.error("chats: SUPABASE_SERVICE_ROLE_KEY is not set");
    return { error: failed };
  }
  const { data: allowed } = await admin.rpc("chat_visible", { p_match: matchId, viewer: uid });
  if (!allowed) return { error: C.gone };
  const path = `${matchId}/${randomUUID()}.${file.ext}`;
  const up = await admin.storage
    .from("chat-media")
    .upload(path, file.data, { contentType: file.contentType });
  if (up.error) {
    console.error(`chats: ${fields.kind} upload failed (${up.error.message})`);
    return { error: failed };
  }
  const caption = fields.caption?.trim().slice(0, MAX_MESSAGE) || null;
  const { data: row, error } = await admin.rpc("send_message", {
    p_sender: uid,
    p_match: matchId,
    p_kind: fields.kind,
    p_body: caption,
    p_flags: caption ? safetyFlags(caption) : [],
    p_media_path: path,
    p_media_width: fields.width,
    p_media_height: fields.height,
    p_media_seconds: fields.seconds ?? null,
    p_reply_to: fields.replyTo,
  });
  if (error) {
    await admin.storage.from("chat-media").remove([path]);
    if (error.code === "P0002") return { error: C.gone };
    if (error.code === "P0001") return { error: C.slowDown };
    console.error(`chats: ${fields.kind} not sent (${error.code})`);
    return { error: failed };
  }
  await tellOther(admin, uid, matchId, caption ?? app.push.message[fields.kind]);
  const { supabase } = await member();
  const [message] = await toMessages(supabase, [row as MessageRow], uid);
  return { message };
}

/** Send a photo: cleaned on the server (upright, re-encoded, location and camera data removed). */
export async function sendPhoto(form: FormData): Promise<Sent> {
  const matchId = String(form.get("match") ?? "");
  const file = form.get("photo");
  if (!UUID.test(matchId)) return { error: C.gone };
  if (!(file instanceof File) || file.size === 0) return { error: C.photoFailed };
  const { uid } = await member();
  let clean;
  try {
    clean = await processPhoto(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof PhotoError) return { error: e.message };
    throw e;
  }
  return sendMedia(
    uid,
    matchId,
    { data: clean.data, contentType: clean.contentType, ext: "webp" },
    {
      kind: "photo",
      width: clean.width,
      height: clean.height,
      caption: String(form.get("caption") ?? ""),
      replyTo: reply(form.get("replyTo")),
    },
    C.photoFailed,
  );
}

/** Step 1 of sending a video: a one-time link to upload it straight to this chat's incoming folder. */
export async function startChatVideo(
  matchId: string,
  size: number,
): Promise<{ path?: string; token?: string; error?: string }> {
  if (!UUID.test(matchId)) return { error: C.gone };
  if (!Number.isFinite(size) || size <= 0) return { error: C.videoFailed };
  if (size > MAX_VIDEO_BYTES) return { error: app.onboarding.steps.photos.videoTooBig };
  const { uid } = await member();
  const admin = createAdminClient();
  if (!admin) return { error: C.videoFailed };
  const { data: allowed } = await admin.rpc("chat_visible", { p_match: matchId, viewer: uid });
  if (!allowed) return { error: C.gone };
  const path = `${matchId}/incoming/${randomUUID()}`;
  const link = await admin.storage.from("chat-media").createSignedUploadUrl(path);
  if (link.error) {
    console.error(`chats: video link (${link.error.message})`);
    return { error: C.videoFailed };
  }
  return { path, token: link.data.token };
}

/** Step 2: check the uploaded video (up to 30 s), strip its location and dates, then send it. */
export async function finishChatVideo(
  matchId: string,
  incoming: string,
  caption?: string,
  replyTo?: string,
): Promise<Sent> {
  if (!UUID.test(matchId) || !isChatIncoming(matchId, incoming)) return { error: C.videoFailed };
  const { uid } = await member();
  const admin = createAdminClient();
  if (!admin) return { error: C.videoFailed };
  try {
    const got = await admin.storage.from("chat-media").download(incoming);
    if (got.error) return { error: C.videoFailed };
    let info, clean;
    try {
      const raw = new Uint8Array(await got.data.arrayBuffer());
      info = inspectVideo(raw, { maxSeconds: CHAT_VIDEO_SECONDS });
      clean = cleanVideo(raw);
    } catch (e) {
      if (e instanceof VideoError) return { error: e.message };
      throw e;
    }
    return await sendMedia(
      uid,
      matchId,
      {
        data: clean,
        contentType: info.contentType,
        ext: info.contentType === "video/quicktime" ? "mov" : "mp4",
      },
      {
        kind: "video",
        width: info.width || 1080,
        height: info.height || 1920,
        seconds: Math.max(1, Math.round(info.seconds)),
        ...(caption ? { caption } : {}),
        replyTo: reply(replyTo),
      },
      C.videoFailed,
    );
  } finally {
    await admin.storage.from("chat-media").remove([incoming]);
  }
}

/** React to a message with one of the six (null takes it away). */
export async function reactTo(
  messageId: string,
  emoji: string | null,
): Promise<{ error?: string }> {
  if (!UUID.test(messageId)) return { error: C.reactFailed };
  const { supabase } = await member();
  const { error } = await supabase.rpc("react", { p_message: messageId, p_emoji: emoji });
  return error ? { error: C.reactFailed } : {};
}

/** Delete for me: hidden only on this member's side. */
export async function hideMessage(messageId: string): Promise<{ error?: string }> {
  if (!UUID.test(messageId)) return { error: C.deleteFailed };
  const { supabase } = await member();
  const { error } = await supabase.rpc("hide_message", { p_message: messageId });
  return error ? { error: C.deleteFailed } : {};
}

/** Delete for everyone (your own message, within an hour); its file is removed too. */
export async function unsendMessage(messageId: string): Promise<{ error?: string }> {
  if (!UUID.test(messageId)) return { error: C.deleteFailed };
  const { supabase } = await member();
  const { data: path, error } = await supabase.rpc("unsend_message", { p_message: messageId });
  if (error) return { error: error.code === "P0001" ? C.tooLateToUnsend : C.deleteFailed };
  if (typeof path === "string" && path) {
    const admin = createAdminClient();
    const gone = await admin?.storage.from(mediaBucket(path)).remove([path]);
    if (gone?.error) console.error(`chats: deleted file left behind (${gone.error.message})`);
  }
  return {};
}

/** Amor Plus: 24 more hours on a new match's 72-hour clock, once per match. */
export async function extendMatch(matchId: string): Promise<string | null> {
  if (!UUID.test(matchId)) return null;
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("extend_match", { p_match: matchId });
  if (error) {
    console.error(`chats: could not extend (${error.code})`);
    return null;
  }
  return (data as string | null) ?? null;
}

/** The chat reached this phone (delivered), and, if it's open, was read. */
export async function markChat(matchId: string, read: boolean): Promise<void> {
  if (!UUID.test(matchId)) return;
  const { supabase } = await member();
  await supabase.rpc("mark_chat", { p_match: matchId, p_read: read });
}

/** Settings: read receipts (blue ticks) on or off, both ways. */
export async function setReadReceipts(on: boolean): Promise<{ error?: string }> {
  const { supabase } = await member();
  const { error } = await supabase.rpc("set_read_receipts", { p_on: on });
  return error ? { error: app.chats.sendFailed } : {};
}

/** Fresh reactions and ticks for an open chat (live updates ring the bell; this fetches them). */
export async function chatExtras(matchId: string) {
  if (!UUID.test(matchId))
    return { reactions: [], theirs: { deliveredUpTo: null, readUpTo: null } };
  const { supabase, uid } = await member();
  const { loadChatExtras } = await import("./data");
  return loadChatExtras(supabase, matchId, uid);
}
