/** Amor's cities. "elsewhere" (the free-text waitlist) is never one of them. */
export const CITY_IDS = ["lagos", "abuja", "port-harcourt"] as const;
export type CityId = (typeof CITY_IDS)[number];
export const CITY_NAMES: Record<CityId, string> = {
  lagos: "Lagos",
  abuja: "Abuja",
  "port-harcourt": "Port Harcourt",
};
export function isCityId(v: unknown): v is CityId {
  return typeof v === "string" && (CITY_IDS as readonly string[]).includes(v);
}
