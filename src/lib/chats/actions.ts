"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { safetyFlags } from "@/lib/safety/patterns";
import { createAdminClient } from "@/lib/supabase/admin";
import { CHAT_VOICE_LIMITS, checkVoice, VoiceError } from "@/lib/voice/check";
import { createServerClient } from "@/lib/supabase/server";
import { MESSAGE_COLUMNS, signVoice, toMessage, type MessageRow } from "./data";
import { MAX_MESSAGE, type ChatMessage } from "./types";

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
  const rows = (data ?? []) as MessageRow[];
  const voice = await signVoice(supabase, rows);
  return rows.map((r) => toMessage(r, uid, r.voice_path ? voice.get(r.voice_path) : undefined));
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
  return { message: toMessage(row as MessageRow, uid, links.get(path)) };
}
