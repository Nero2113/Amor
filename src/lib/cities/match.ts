import type { CityId } from "./types";

/** What people type for each Amor city, after `squash` (lowercase, letters only). Kept in step with the
 *  `city_aliases` table (Phase 7B). */
export const CITY_ALIASES: Record<CityId, string[]> = {
  lagos: ["lagos", "eko"],
  abuja: ["abuja", "fct"],
  "port-harcourt": ["portharcourt", "ph", "phc"],
};

/** Lowercase letters only, without a trailing "city", "state" or "fct" (so "Abuja FCT" is "abuja"). */
export function squash(typed: string): string {
  const s = typed.toLowerCase().replace(/[^a-z]/g, "");
  const t = s.replace(/(city|state)$/, "");
  return t.length > 3 && t.endsWith("fct") ? t.slice(0, -3) : t;
}

/** The Amor city someone means by what they typed in "Somewhere else", or null. Whole names only:
 *  "Phoenix" is not Port Harcourt. */
export function matchCity(typed: string): CityId | null {
  const s = squash(typed);
  if (!s) return null;
  for (const [id, names] of Object.entries(CITY_ALIASES) as [CityId, string[]][])
    if (names.includes(s)) return id;
  return null;
}
