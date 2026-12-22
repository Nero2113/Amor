import type { MatchPhoto } from "@/lib/matches/data";
import type { SafetyFlag } from "@/lib/safety/patterns";

export type PromptQuote = { question: string; answer: string };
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
  /** A reply to one of their prompts: the prompt it answers. */
  promptQuote?: PromptQuote;
  /** Safety tips, shown only to the person who received the message. */
  flags: SafetyFlag[];
  at: string;
};

export type ChatSummary = {
  matchId: string;
  person: { id: string | null; name: string; photo?: MatchPhoto; deleted: boolean };
  last?: { kind: ChatMessage["kind"]; body?: string; mine?: boolean; deleted?: boolean };
  lastAt: string;
  /** Set until someone writes: when the match expires (the 72-hour rule). */
  expiresAt: string | null;
};

export type ChatPerson = { id: string | null; name: string; photo?: MatchPhoto; deleted: boolean };

/** What the thread saves through (design previews pass stand-ins). */
type Sent = Promise<{ message?: ChatMessage; error?: string }>;
type Done = Promise<{ error?: string }>;
export type ChatActions = {
  sendText: (matchId: string, body: string, replyTo?: string, quote?: PromptQuote) => Sent;
  newerThan: (matchId: string, after: string) => Promise<ChatMessage[]>;
  /** Amor Plus: add 24 hours to a new match's clock (once). The new deadline, or null. */
  extend?: (matchId: string) => Promise<string | null>;
  /** Voice notes (form: match, voice file, seconds). Left out in previews without a mic. */
  sendVoice?: (form: FormData) => Promise<{ message?: ChatMessage; error?: string }>;
  /** Photos (form: match, photo, caption, replyTo). */
  sendPhoto?: (form: FormData) => Sent;
  /** Videos: a one-time upload link, then the server checks and sends it. */
  startVideo?: (
    matchId: string,
    size: number,
  ) => Promise<{ path?: string; token?: string; error?: string }>;
  finishVideo?: (matchId: string, path: string, caption?: string, replyTo?: string) => Sent;
  react?: (messageId: string, emoji: string | null) => Done;
  hide?: (messageId: string) => Done;
  unsend?: (messageId: string) => Done;
  /** Delivered (and read, while the chat is open). */
  mark?: (matchId: string, read: boolean) => Promise<void>;
  extras?: (matchId: string) => Promise<{
    reactions: { messageId: string; emoji: string; mine: boolean }[];
    theirs: { deliveredUpTo: string | null; readUpTo: string | null };
  }>;
};

export const MAX_MESSAGE = 1000;
