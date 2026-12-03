import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { EventCard } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Upcoming and ongoing events in the member's city, soonest first. Never who's going. */
export async function loadWhatsOn(supabase: Client): Promise<EventCard[]> {
  const { data, error } = await supabase.rpc("whats_on");
  if (error) throw new Error(`events: could not load (${error.code})`);
  return (
    (data ?? []) as {
      id: string;
      name: string;
      venue: string;
      area_name: string;
      starts_at: string;
      ends_at: string;
      link: string;
      description: string | null;
      organiser: string;
      can_check_in: boolean;
    }[]
  ).map((r) => ({
    id: r.id,
    name: r.name,
    venue: r.venue,
    area: r.area_name,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    link: r.link,
    description: r.description,
    organiser: r.organiser,
    canCheckIn: r.can_check_in,
  }));
}
