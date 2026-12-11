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

export type MoveReason = "not_confirmed" | "too_soon" | "other";
/** The member's latest request to move city. */
export type MyMove = {
  id: string;
  toCity: string;
  toCityName: string;
  toAreaName: string;
  status: "pending" | "approved" | "declined" | "cancelled";
  reason: MoveReason | null;
};
export type MoveActions = {
  request: (city: string, area: number, note: string) => Promise<{ error?: string; move?: MyMove }>;
  cancel: (id: string) => Promise<{ ok: boolean }>;
};
/** An open request on the staff Moves page. */
export type AdminMove = {
  id: string;
  firstName: string;
  fromCity: string;
  fromArea: string | null;
  toCity: string;
  toArea: string;
  note: string | null;
  createdAt: string;
  accountAgeDays: number;
  pastMoves: number;
  hasPlus: boolean;
  upcomingTickets: number;
};
export type MovesActions = {
  /** `gone`: the request was no longer open (another staff member decided it, or the member can't move now). */
  decide: (
    id: string,
    approve: boolean,
    reason: MoveReason | null,
  ) => Promise<{ ok: boolean; gone?: boolean }>;
};

/** Areas in city order (Lagos first), then by name: editors default to the first one. */
export function byCity<T extends { name: string; cityId?: string }>(a: T, b: T): number {
  const i = (x: T) => {
    const n = (CITY_IDS as readonly string[]).indexOf(x.cityId ?? "lagos");
    return n < 0 ? CITY_IDS.length : n;
  };
  return i(a) - i(b) || a.name.localeCompare(b.name);
}
