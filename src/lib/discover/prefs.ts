/** What a member wants to see in their deck. (Closeness isn't a filter: it shapes the order.) */
export type DiscoveryPrefs = { ageMin: number; ageMax: number };
export const DEFAULT_PREFS: DiscoveryPrefs = { ageMin: 18, ageMax: 99 };
const ERROR = "Choose ages between 18 and 99.";
const clampAge = (n: number) => Math.min(99, Math.max(18, n));

/** Read the age range from the filters form: clamped to 18–99, and swapped if upside down. */
export function parseAgeRange(
  minRaw: string,
  maxRaw: string,
): { ok: true; value: DiscoveryPrefs } | { ok: false; error: string } {
  if (!/^\d{1,3}$/.test(minRaw.trim()) || !/^\d{1,3}$/.test(maxRaw.trim()))
    return { ok: false, error: ERROR };
  const [a, b] = [clampAge(Number(minRaw)), clampAge(Number(maxRaw))];
  return { ok: true, value: { ageMin: Math.min(a, b), ageMax: Math.max(a, b) } };
}
