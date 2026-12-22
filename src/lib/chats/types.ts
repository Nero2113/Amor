import type { MatchPhoto } from "@/lib/matches/data";
import type { SafetyFlag } from "@/lib/safety/patterns";

export type DateEvent = "proposed" | "set" | "changed" | "cancelled" | "lapsed";
export type ChatMessage = {
  id: string;
  mine: boolean;
  kind: "text" | "voice" | "photo" | "video" | "date";
  /** Text, a photo or video caption, or a date card's summary. */
  body?: string;
  voiceUrl?: string;
  /** A photo or video (1-hour private link) and its shape. */
  mediaUrl?: string;
  width?: number;
  height?: number;
  /** A voice note's or video's length. */
  seconds?: number;
  /** The message this one replies to. */
  replyTo?: string;
  /** Deleted for everyone: shown as "This message was deleted". */
  deleted?: true;
  datePlanId?: string;
  dateEvent?: DateEvent;
  /** Safety tips, shown only to the person who received the message. */
  flags: SafetyFlag[];
  at: string;
};

export type ChatSummary = {
  matchId: string;
  person: { id: string | null; name: string; photo?: MatchPhoto; deleted: boolean };
  last?: { kind: ChatMessage["kind"]; body?: string; mine?: boolean };
  lastAt: string;
  /** Set until someone writes: when the match expires (the 72-hour rule). */
  expiresAt: string | null;
};

export type ChatPerson = { id: string | null; name: string; photo?: MatchPhoto; deleted: boolean };

/** What the thread saves through (design previews pass stand-ins). */
export type ChatActions = {
  sendText: (matchId: string, body: string) => Promise<{ message?: ChatMessage; error?: string }>;
  newerThan: (matchId: string, after: string) => Promise<ChatMessage[]>;
  /** Voice notes (form: match, voice file, seconds). Left out in previews without a mic. */
  sendVoice?: (form: FormData) => Promise<{ message?: ChatMessage; error?: string }>;
};

export const MAX_MESSAGE = 1000;
