import app from "@/content/app.json";

const S = app.studio.show;

export const priceLabel = (naira: number | null | undefined): string | null =>
  naira == null
    ? null
    : naira === 0
      ? S.free
      : S.price.replace("{amount}", naira.toLocaleString("en-NG"));

export function agesLabel(
  min: number | null | undefined,
  max: number | null | undefined,
): string | null {
  if (min != null && max != null)
    return S.ages.replace("{min}", String(min)).replace("{max}", String(max));
  if (min != null) return S.agesFrom.replace("{min}", String(min));
  if (max != null) return S.agesTo.replace("{max}", String(max));
  return null;
}

export const capacityLabel = (n: number | null | undefined): string | null =>
  n == null ? null : S.capacity.replace("{n}", String(n));

export const CATEGORIES = [
  "party",
  "games",
  "brunch",
  "talk",
  "speed_dating",
  "outdoors",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];
export const categoryLabel = (c: string): string =>
  (app.studio.categories as Record<string, string>)[c] ?? app.studio.categories.other;

/** A colour per category, for cards without an approved poster. */
export const CATEGORY_TONE: Record<Category, string> = {
  party: "from-[#6B1D2F] to-[#FF6B4A]",
  games: "from-[#2E5E4E] to-[#7FC8A9]",
  brunch: "from-[#FFB547] to-[#FFD66B]",
  talk: "from-[#3B4A8C] to-[#8FA3E8]",
  speed_dating: "from-[#FF6B4A] to-[#FFD9CC]",
  outdoors: "from-[#3E7C3A] to-[#B8E07A]",
  other: "from-[#6B1D2F] to-[#B8475E]",
};
