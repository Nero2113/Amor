import app from "@/content/app.json";

export type NightTheme = "throwback" | "foodie" | "holiday";
const THEMES: NightTheme[] = ["throwback", "foodie", "holiday"];
const DAY = 24 * 60 * 60 * 1000;
const FIRST_FRIDAY = Date.UTC(2026, 0, 2); // 2 Jan 2026, a Friday
/** Lagos has no daylight saving: always UTC+1. */
const lagos = (now: Date) => new Date(now.getTime() + 60 * 60 * 1000);

/** Friday 7–11pm in Lagos. */
export function isDateNight(now: Date): boolean {
  const l = lagos(now);
  const minutes = l.getUTCHours() * 60 + l.getUTCMinutes();
  return l.getUTCDay() === 5 && minutes >= 19 * 60 && minutes < 23 * 60;
}

/** This week's theme: rotates every Friday. */
export function nightTheme(now: Date): NightTheme {
  const l = lagos(now);
  const day = Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate());
  const weeks = Math.floor((day - FIRST_FRIDAY) / (7 * DAY));
  return THEMES[((weeks % 3) + 3) % 3]!;
}

/** The theme's prompt for a chat tonight (stable all night); `offset` steps to the next. */
export function themePrompt(theme: NightTheme, matchId: string, day: string, offset = 0): string {
  const prompts = app.dates.night.themes[theme].prompts;
  let h = 0x811c9dc5;
  for (const ch of `${matchId}:${day}:${theme}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return prompts[(h + offset) % prompts.length]!;
}
