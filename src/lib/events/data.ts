import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import { mediaUrls } from "@/lib/studio/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventsLink } from "@/lib/site/urls";
import { loadOptional, toMyEventTicket, toOption } from "./buy";
import type { EventCard, MyEventTicket, OrganiserPageData, TicketOption } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Upcoming and ongoing events in the member's city, soonest first (or just `only`). Never who's going. */
export async function loadWhatsOn(
  supabase: Client,
  only?: string | string[],
): Promise<EventCard[]> {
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
  )
    .map((r) => ({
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
      onAmor: r.link === eventsLink(),
    }))
    .filter((c) => !only || [only].flat().includes(c.id));
  if (cards.length === 0) return cards;
  await markSoldOnAmor(supabase, cards);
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

/** Paid events with their own link may still sell on Amor: ask (never fails What's on; before organiser tickets
 *  are in the database the answer is just "no"). */
async function markSoldOnAmor(supabase: Client, cards: EventCard[]) {
  await Promise.all(
    cards
      .filter((c) => !c.onAmor && (c.priceNaira ?? 0) > 0)
      .map(async (c) => {
        const options = await loadTicketOptions(supabase, c.id).catch(() => null);
        if (options?.length) c.onAmor = true;
      }),
  );
}

/** An event's ticket types for members, or null before organiser tickets are in the database. */
export async function loadTicketOptions(
  supabase: Client,
  eventId: string,
): Promise<TicketOption[] | null> {
  return loadOptional(() => supabase.rpc("event_ticket_options", { p_event: eventId }), toOption);
}

/** My organiser-event tickets ([] before organiser tickets are in the database). */
export async function loadMyEventTickets(supabase: Client): Promise<MyEventTicket[]> {
  return (await loadOptional(() => supabase.rpc("my_event_tickets"), toMyEventTicket)) ?? [];
}

/** An organiser's page (/o/<slug>), or null: unknown or removed organiser, or the database has no pages yet. */
export async function loadOrganiserPage(
  supabase: Client,
  slug: string,
): Promise<OrganiserPageData | null> {
  const { data, error } = await supabase.rpc("organiser_page", { p_slug: slug });
  if (error) console.error(`organiser page: could not load (${error.code})`);
  if (error || !data) return null;
  const r = data as {
    slug: string;
    organisation: string;
    mine: boolean;
    following: boolean;
    followers: number | null;
    upcoming: { id: string }[];
    past: { name: string; starts_at: string }[];
  };
  return {
    slug: r.slug,
    organisation: r.organisation,
    mine: r.mine,
    following: r.following,
    followers: r.followers,
    // The same cards as What's on (posters, prices, Get tickets), for this organiser's ids.
    upcoming: r.upcoming.length
      ? await loadWhatsOn(
          supabase,
          r.upcoming.map((e) => e.id),
        )
      : [],
    past: r.past.map((e) => ({ name: e.name, startsAt: e.starts_at })),
  };
}
