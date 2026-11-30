"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { safetyFlags } from "@/lib/safety/patterns";
import { createAdminClient } from "@/lib/supabase/admin";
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
    console.error(`chats: message not sent (${error.code})`);
    return { error: C.sendFailed };
  }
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
