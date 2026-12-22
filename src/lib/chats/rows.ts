import type { SafetyFlag } from "@/lib/safety/patterns";
import type { ChatMessage, DateEvent } from "./types";

/** A `messages` row as the server reads it (MESSAGE_COLUMNS). */
export type MessageRow = {
  id: string;
  sender: string;
  kind: ChatMessage["kind"];
  body: string | null;
  voice_path: string | null;
  voice_seconds: number | null;
  flags: string[] | null;
  created_at: string;
  media_path: string | null;
  media_width: number | null;
  media_height: number | null;
  media_seconds: number | null;
  reply_to: string | null;
  deleted_at: string | null;
  date_plan_id: string | null;
  date_event: string | null;
  quote_question: string | null;
  quote_answer: string | null;
};
export const MESSAGE_COLUMNS =
  "id, sender, kind, body, voice_path, voice_seconds, flags, created_at, media_path, media_width, media_height, media_seconds, reply_to, deleted_at, date_plan_id, date_event, quote_question, quote_answer";

/** A database row as the viewer sees it: tips only on messages they received; links for files. */
export function toMessage(
  r: MessageRow,
  me: string,
  links: { voice?: string; media?: string } = {},
): ChatMessage {
  const mine = r.sender === me;
  if (r.deleted_at)
    return { id: r.id, mine, kind: r.kind, deleted: true, flags: [], at: r.created_at };
  return {
    id: r.id,
    mine,
    kind: r.kind,
    ...(r.body ? { body: r.body } : {}),
    ...(links.voice ? { voiceUrl: links.voice } : {}),
    ...(links.media ? { mediaUrl: links.media } : {}),
    ...(r.voice_seconds ? { seconds: r.voice_seconds } : {}),
    ...(r.media_seconds ? { seconds: r.media_seconds } : {}),
    ...(r.media_width && r.media_height ? { width: r.media_width, height: r.media_height } : {}),
    ...(r.reply_to ? { replyTo: r.reply_to } : {}),
    ...(r.date_plan_id ? { datePlanId: r.date_plan_id } : {}),
    ...(r.date_event ? { dateEvent: r.date_event as DateEvent } : {}),
    ...(r.quote_question && r.quote_answer
      ? { promptQuote: { question: r.quote_question, answer: r.quote_answer } }
      : {}),
    flags: mine ? [] : ((r.flags ?? []) as SafetyFlag[]),
    at: r.created_at,
  };
}
