import app from "@/content/app.json";

const GAMES = app.chats.games.prompts;
const DAY = 24 * 60 * 60 * 1000;

/** A chat is quiet when it has a message and nobody has written for 24 hours. */
export function isQuiet(lastAt: string | null, now: Date): boolean {
  if (!lastAt) return false;
  return now.getTime() - new Date(lastAt).getTime() >= DAY;
}

/** Today's game for a chat: the same all day, a different one most days; `offset` steps to the
 *  next ("Another one"). */
export function gameFor(matchId: string, day: string, offset = 0): string {
  // FNV-1a over the chat and the day: stable, spread out, no randomness.
  let h = 0x811c9dc5;
  for (const ch of `${matchId}:${day}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return GAMES[(h + offset) % GAMES.length]!;
}
