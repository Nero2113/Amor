/** One emoji with its Unicode name (shown on hover and read out by screen readers). */
export type Emoji = { char: string; name: string };
export type EmojiGroup = { id: string; icon: string; emoji: Emoji[] };
type RawGroup = { slug: string; emojis: { emoji: string; name: string; emoji_version: string }[] };

/** Emoji 13.0 (2020) and older: shown properly on nearly every phone in use. Newer ones (🫠, 🫶…)
 *  appear as empty boxes on older phones, so they're left out. */
export const MAX_EMOJI_VERSION = 13.0;
const ICONS: Record<string, string> = {
  smileys_emotion: "😊",
  people_body: "👋",
  animals_nature: "🌴",
  food_drink: "🍲",
  travel_places: "✈️",
  activities: "⚽",
  objects: "💡",
  symbols: "❤️",
  flags: "🏁",
};

/** The official Unicode emoji list (unicode-emoji-json), in its groups, without too-new emoji. */
export function supportedGroups(data: readonly RawGroup[]): EmojiGroup[] {
  return data
    .filter((g) => g.slug in ICONS)
    .map((g) => ({
      id: g.slug,
      icon: ICONS[g.slug]!,
      emoji: g.emojis
        .filter((e) => parseFloat(e.emoji_version) <= MAX_EMOJI_VERSION)
        .map((e) => ({ char: e.emoji, name: e.name })),
    }));
}

/** Emoji whose name contains every word typed ("red heart", "nigeria"). */
export function searchEmoji(groups: readonly EmojiGroup[], query: string): Emoji[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return groups
    .flatMap((g) => g.emoji)
    .filter((e) => words.every((w) => e.name.toLowerCase().includes(w)));
}

/** Loaded only when the panel opens, so chats stay quick to open. */
export async function loadEmojiGroups(): Promise<EmojiGroup[]> {
  const data = (await import("unicode-emoji-json/data-by-group.json")).default as RawGroup[];
  return supportedGroups(data);
}

export const RECENT_MAX = 24;

/** Put an emoji where the cursor is (replacing any selected text); says where the cursor goes next. */
export function insertAt(text: string, start: number, end: number, emoji: string) {
  const next = text.slice(0, start) + emoji + text.slice(end);
  return { text: next, caret: start + emoji.length };
}

/** The recently used list: this one first, no repeats, at most 24. */
export function rememberEmoji(recent: readonly string[], emoji: string): string[] {
  return [emoji, ...recent.filter((e) => e !== emoji)].slice(0, RECENT_MAX);
}
