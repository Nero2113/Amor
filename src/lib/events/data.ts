import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import { mediaUrls } from "@/lib/studio/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventCard } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Upcoming and ongoing events in the member's city, soonest first. Never who's going. */
export async function loadWhatsOn(supabase: Client): Promise<EventCard[]> {
  const { data, error } = await supabase.rpc("whats_on");
  if (error) throw new Error(`events: could not load (${error.code})`);
  const cards = (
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
      category?: string;
      price_naira?: number | null;
      dress_code?: string | null;
      age_min?: number | null;
      age_max?: number | null;
      capacity?: number | null;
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
    category: r.category ?? "other",
    priceNaira: r.price_naira ?? null,
    dressCode: r.dress_code ?? null,
    ageMin: r.age_min ?? null,
    ageMax: r.age_max ?? null,
    capacity: r.capacity ?? null,
    posterUrl: null as string | null,
    trailerUrl: null as string | null,
  }));
  if (cards.length === 0) return cards;
  // Approved posters and trailers only (the database decides); a failure just means plain cards.
  const { data: media, error: mediaError } = await supabase.rpc("event_media_paths", {
    p_ids: cards.map((c) => c.id),
  });
  const admin = createAdminClient();
  if (mediaError || !admin || !media?.length) return cards;
  const rows = media as { event_id: string; kind: "poster" | "trailer"; storage_path: string }[];
  const urls = await mediaUrls(
    admin,
    rows.map((m) => m.storage_path),
  );
  for (const m of rows) {
    const card = cards.find((c) => c.id === m.event_id);
    if (!card) continue;
    if (m.kind === "poster") card.posterUrl = urls[m.storage_path] ?? null;
    else card.trailerUrl = urls[m.storage_path] ?? null;
  }
  return cards;
}
