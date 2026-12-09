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

/** A city as admins see it on the Cities page. */
export type AdminCity = {
  cityId: string;
  cityName: string;
  open: boolean;
  openedAt: string | null;
  women: number;
  men: number;
  womenVerified: number;
  menVerified: number;
  typedNoArea: number;
};
export type TypedCity = { cityName: string; people: number };
export type CitiesActions = {
  list: () => Promise<{ cities: AdminCity[]; typed: TypedCity[] }>;
  open: (cityId: string) => Promise<{ ok: boolean }>;
};
