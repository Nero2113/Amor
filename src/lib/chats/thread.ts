import app from "@/content/app.json";
import type { ChatMessage } from "./types";

const C = app.chats;
const LAGOS = "Africa/Lagos";
const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: LAGOS }).format(d);

/** "Today", "Yesterday", or "Fri 18 Dec" (Lagos days). */
export function dayLabel(iso: string, now: Date): string {
  const day = ymd(new Date(iso));
  if (day === ymd(now)) return C.today;
  if (day === ymd(new Date(now.getTime() - 86_400_000))) return C.yesterday;
  const d = new Date(iso);
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: LAGOS, ...o }).format(d);
  return `${part({ weekday: "short" })} ${part({ day: "numeric" })} ${part({ month: "short" })}`;
}

/** Messages under their day separators, oldest first. */
export function groupByDay(messages: ChatMessage[], now: Date) {
  const groups: { label: string; messages: ChatMessage[] }[] = [];
  for (const m of messages) {
    const label = dayLabel(m.at, now);
    const last = groups.at(-1);
    if (last?.label === label) last.messages.push(m);
    else groups.push({ label, messages: [m] });
  }
  return groups;
}

export type Tick = "sent" | "delivered" | "read";
/** ✓ sent · ✓✓ delivered · blue ✓✓ read, on your own messages only. */
export function tickFor(
  m: ChatMessage,
  theirs: { deliveredUpTo: string | null; readUpTo: string | null },
): Tick | null {
  if (!m.mine || m.kind === "date" || m.deleted) return null;
  if (theirs.readUpTo && theirs.readUpTo >= m.at) return "read";
  if (theirs.deliveredUpTo && theirs.deliveredUpTo >= m.at) return "delivered";
  return "sent";
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const cut = (s: string) => (s.length > 80 ? `${s.slice(0, 79)}…` : s);

/** One line for a reply's quote and the chat list. */
export function preview(m: ChatMessage): string {
  if (m.deleted) return C.messageDeleted;
  switch (m.kind) {
    case "photo":
      return `📷 ${m.body ? cut(m.body) : C.photo}`;
    case "video":
      return `🎥 ${m.body ? cut(m.body) : C.video}`;
    case "voice":
      return `🎤 ${C.voice.replace("{time}", clock(m.seconds ?? 0))}`;
    default:
      return cut(m.body ?? "");
  }
}

/** The chat list's last-message line (from my_chats: a kind and maybe a body; no body = deleted). */
export function listPreview(last: {
  kind: ChatMessage["kind"];
  body?: string;
  deleted?: boolean;
}): string {
  if (last.deleted) return C.messageDeleted;
  if (last.kind === "voice") return `🎙 ${C.voiceNote}`;
  if (!last.body && last.kind !== "photo" && last.kind !== "video") return C.messageDeleted;
  return preview({
    id: "",
    mine: false,
    flags: [],
    at: "",
    kind: last.kind,
    ...(last.body ? { body: last.body } : {}),
  });
}

/** Where a new match leads (the match moment, the match notification): straight into the
 *  chat, with their prompts open to reply to. */
export const matchChatPath = (matchId: string) => `/chats/${matchId}?start=1`;
