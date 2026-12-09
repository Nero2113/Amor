import "server-only";
import { loadMyTickets } from "@/lib/mixers/data";
import { createServerClient } from "@/lib/supabase/server";
import { isCityId, type CityId } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

export type CityStatus = {
  cityId: string;
  cityName: string;
  open: boolean;
  /** People waiting in a closed city (one total, never split by gender); null when open. */
  waiting: number | null;
  /** "Somewhere else" members whose typed city is an Amor city. */
  suggestedCity: CityId | null;
};

/** The signed-in member's city: open, or how many are waiting for it. Null for no profile yet. */
export async function loadCityStatus(supabase: Client): Promise<CityStatus | null> {
  const { data, error } = await supabase.rpc("my_city_status");
  if (error) throw new Error(`cities: status (${error.code})`);
  const r = ((data ?? []) as Record<string, unknown>[])[0];
  if (!r) return null;
  return {
    cityId: String(r.city_id),
    cityName: String(r.city_name),
    open: r.open === true,
    waiting: typeof r.waiting === "number" ? r.waiting : null,
    suggestedCity: isCityId(r.suggested_city) ? r.suggested_city : null,
  };
}

/** The member's city for copy ("Events in {city}"): an Amor city's name, Lagos otherwise. Never throws. */
export async function myCity(supabase: Client): Promise<{ id: string; name: string }> {
  try {
    const s = await loadCityStatus(supabase);
    if (s && isCityId(s.cityId)) return { id: s.cityId, name: s.cityName };
  } catch (e) {
    console.error(e);
  }
  return { id: "lagos", name: "Lagos" };
}

/** Paid tickets for mixers still to come, for the waiting card (reachable even from a closed city). */
export async function loadUpcomingTickets(
  supabase: Client,
): Promise<{ mixerId: string; mixerName: string; startsAt: string }[]> {
  const now = Date.now();
  return (await loadMyTickets(supabase))
    .filter((t) => t.status === "paid" && t.mixerStatus === "live" && Date.parse(t.endsAt) > now)
    .map((t) => ({ mixerId: t.mixerId, mixerName: t.mixerName, startsAt: t.startsAt }));
}
