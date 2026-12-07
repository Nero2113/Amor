import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { Guest, MixerClass, MixerSummary, MyTicket, Purchase, SitRequest } from "./types";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

export async function loadMixersOn(supabase: Supabase): Promise<MixerSummary[]> {
  const { data, error } = await supabase.rpc("mixers_on");
  if (error) throw new Error(`mixers: ${error.code}`);
  return ((data ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    name: String(m.name),
    venue: String(m.venue),
    area: String(m.area_name),
    startsAt: String(m.starts_at),
    endsAt: String(m.ends_at),
    fromKobo: Number(m.from_kobo),
  }));
}

export async function loadClasses(supabase: Supabase, mixerId: string): Promise<MixerClass[]> {
  const { data, error } = await supabase.rpc("mixer_detail", { p_id: mixerId });
  if (error) throw new Error(`mixer classes: ${error.code}`);
  return ((data ?? []) as Record<string, unknown>[]).map((c) => ({
    id: String(c.class_id),
    name: String(c.class_name),
    priceKobo: Number(c.price_kobo),
    amountKobo: Number(c.amount_kobo),
    perks: (c.perks as string[]) ?? [],
    vipSee: !!c.vip_see,
    vipSit: !!c.vip_sit,
    state: c.state as MixerClass["state"],
    offerUntil: (c.offer_until as string | null) ?? null,
  }));
}

export async function loadMyTickets(supabase: Supabase): Promise<MyTicket[]> {
  const { data, error } = await supabase.rpc("my_tickets");
  if (error) throw new Error(`tickets: ${error.code}`);
  return ((data ?? []) as Record<string, unknown>[]).map((t) => ({
    id: String(t.ticket_id),
    mixerId: String(t.mixer_id),
    mixerName: String(t.mixer_name),
    venue: String(t.venue),
    area: String(t.area_name),
    startsAt: String(t.starts_at),
    endsAt: String(t.ends_at),
    mixerStatus: t.mixer_status as MyTicket["mixerStatus"],
    className: String(t.class_name),
    perks: (t.perks as string[]) ?? [],
    vipSee: !!t.vip_see,
    vipSit: !!t.vip_sit,
    status: t.status as MyTicket["status"],
    heldUntil: (t.held_until as string | null) ?? null,
    showToVip: !!t.show_to_vip,
    qrToken: (t.qr_token as string | null) ?? null,
    changeRefundUntil: (t.change_refund_until as string | null) ?? null,
  }));
}

/** A mixer's details for its page (null when it isn't on: cancelled, ended, or another city). */
export async function loadMixer(supabase: Supabase, id: string): Promise<MixerSummary | null> {
  return (await loadMixersOn(supabase)).find((m) => m.id === id) ?? null;
}

async function photoLinks(supabase: Supabase, paths: (string | null)[]) {
  const wanted = paths.filter((p): p is string => !!p);
  if (!wanted.length) return new Map<string, string>();
  const { data } = await supabase.storage.from("photos").createSignedUrls(wanted, 60 * 60);
  return new Map(
    (data ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path!, s.signedUrl]),
  );
}

export async function loadGuests(supabase: Supabase, mixerId: string): Promise<Guest[]> {
  const { data, error } = await supabase.rpc("whos_coming", { p_mixer: mixerId });
  if (error) return [];
  const rows = (data ?? []) as Record<string, unknown>[];
  const links = await photoLinks(
    supabase,
    rows.map((r) => r.photo_path as string | null),
  );
  return rows.map((r) => ({
    id: String(r.user_id),
    firstName: String(r.first_name),
    age: Number(r.age),
    photoUrl: links.get(r.photo_path as string) ?? null,
    request: r.request_status as Guest["request"],
  }));
}

export async function loadSitRequests(supabase: Supabase, mixerId: string): Promise<SitRequest[]> {
  const { data, error } = await supabase.rpc("sit_requests_for_me", { p_mixer: mixerId });
  if (error) return [];
  const rows = (data ?? []) as Record<string, unknown>[];
  const links = await photoLinks(
    supabase,
    rows.map((r) => r.from_photo_path as string | null),
  );
  return rows.map((r) => ({
    id: String(r.request_id),
    firstName: String(r.from_first_name),
    age: Number(r.from_age),
    photoUrl: links.get(r.from_photo_path as string) ?? null,
    status: r.status as SitRequest["status"],
  }));
}

/** Settings → Purchases: payments that went through (not checkouts that were never finished). */
export async function loadPurchases(supabase: Supabase): Promise<Purchase[]> {
  const { data, error } = await supabase.rpc("my_purchases");
  if (error) throw new Error(`purchases: ${error.code}`);
  return ((data ?? []) as Record<string, unknown>[])
    .filter((p) => p.status !== "initiated")
    .map((p) => ({
      reference: String(p.reference),
      mixerName: String(p.mixer_name),
      className: String(p.class_name),
      priceKobo: Number(p.price_kobo),
      feeKobo: Number(p.fee_kobo),
      amountKobo: Number(p.amount_kobo),
      status: p.status as Purchase["status"],
      paidAt: (p.paid_at as string | null) ?? null,
      refundedAt: (p.refunded_at as string | null) ?? null,
    }));
}

/** Does the member hold a paid ticket for a mixer that hasn't ended? (Deleting the account won't refund it.) */
export async function hasUnusedTickets(supabase: Supabase): Promise<boolean> {
  const tickets = await loadMyTickets(supabase).catch(() => []);
  const now = Date.now();
  return tickets.some((t) => t.status === "paid" && Date.parse(t.endsAt) > now);
}
