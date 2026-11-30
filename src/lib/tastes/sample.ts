import type { Taste } from "./data";

/** The loves / can't-stand list, for design previews only (no database there). A unit test
 *  keeps it the same as the list in the database migration. */
export const SAMPLE_TASTES: Taste[] = [
  { id: "jollof", label: "Jollof", emoji: "🍛" },
  { id: "suya", label: "Suya", emoji: "🍢" },
  { id: "owambe", label: "Owambe", emoji: "🎉" },
  { id: "afrobeats", label: "Afrobeats", emoji: "🎶" },
  { id: "amapiano", label: "Amapiano", emoji: "🪘" },
  { id: "beach-days", label: "Beach days", emoji: "🏖️" },
  { id: "clubbing", label: "Clubbing", emoji: "🪩" },
  { id: "karaoke", label: "Karaoke", emoji: "🎤" },
  { id: "church", label: "Church", emoji: "⛪" },
  { id: "mosque", label: "Mosque", emoji: "🕌" },
  { id: "football", label: "Football", emoji: "⚽" },
  { id: "nollywood", label: "Nollywood", emoji: "🎬" },
  { id: "gym", label: "Gym", emoji: "🏋️" },
  { id: "books", label: "Books", emoji: "📚" },
  { id: "travel", label: "Travel", emoji: "✈️" },
  { id: "cooking", label: "Cooking", emoji: "🍳" },
  { id: "gaming", label: "Gaming", emoji: "🎮" },
  { id: "fashion", label: "Fashion", emoji: "👗" },
  { id: "art", label: "Art", emoji: "🎨" },
  { id: "podcasts", label: "Podcasts", emoji: "🎧" },
  { id: "dancing", label: "Dancing", emoji: "💃" },
  { id: "road-trips", label: "Road trips", emoji: "🚗" },
  { id: "brunch", label: "Brunch", emoji: "🥞" },
  { id: "pepper-soup", label: "Pepper soup", emoji: "🍲" },
  { id: "small-chops", label: "Small chops", emoji: "🥟" },
  { id: "comedy-shows", label: "Comedy shows", emoji: "😂" },
  { id: "live-music", label: "Live music", emoji: "🎷" },
  { id: "tech", label: "Tech", emoji: "💻" },
  { id: "hiking", label: "Hiking", emoji: "🥾" },
  { id: "early-mornings", label: "Early mornings", emoji: "🌅" },
  { id: "late-nights", label: "Late nights", emoji: "🌙" },
  { id: "dogs", label: "Dogs", emoji: "🐶" },
  { id: "cats", label: "Cats", emoji: "🐱" },
  { id: "traffic", label: "Traffic", emoji: "🚦" },
  { id: "loud-music", label: "Loud music", emoji: "🔊" },
  { id: "smoking", label: "Smoking", emoji: "🚬" },
  { id: "lateness", label: "Lateness", emoji: "⏰" },
  { id: "bad-network", label: "Bad network", emoji: "📶" },
  { id: "nepa", label: "NEPA taking light", emoji: "💡" },
  { id: "spicy-food", label: "Spicy food", emoji: "🌶️" },
];

/** Sample picks by id, for previews. */
export const sampleTastes = (...ids: string[]): Taste[] =>
  ids.map((id) => SAMPLE_TASTES.find((t) => t.id === id)!).filter(Boolean);
