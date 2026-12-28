/**
 * Organiser ticket maths and the Studio editor's rows. Pure: the database (save_ticket_types, save_promos,
 * event_checkout_hold) is what enforces the rules; this mirrors them so the sheet can say what's wrong.
 */

const LAGOS = 60 * 60 * 1000; // UTC+1, no daylight saving
const toIso = (local: string) => new Date(`${local}:00+01:00`).toISOString();
const toLocal = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + LAGOS).toISOString().slice(0, 16) : "";

/** Amor keeps 10%, to the nearest naira; the organiser gets the rest. */
export function organiserShare(priceKobo: number): { amorKobo: number; organiserKobo: number } {
  const amorKobo = Math.round(priceKobo / 1000) * 100;
  return { amorKobo, organiserKobo: priceKobo - amorKobo };
}

/** What a type costs at `now`: the early-bird price until earlyUntil, then the price. */
export function currentPrice(
  type: { priceKobo: number; earlyPriceKobo?: number | null; earlyUntil?: string | null },
  now: string,
): number {
  return type.earlyPriceKobo != null &&
    type.earlyUntil != null &&
    Date.parse(now) < Date.parse(type.earlyUntil)
    ? type.earlyPriceKobo
    : type.priceKobo;
}

/** One ticket type as typed in the editor (naira, and Lagos date-times). */
export type TypeRow = {
  key: string;
  id?: string;
  name: string;
  price: string;
  places: string;
  perks: string;
  earlyPrice: string;
  earlyUntil: string;
  sold: number;
};
export type PromoRow = {
  key: string;
  id?: string;
  code: string;
  percent: string;
  maxUses: string;
  endsAt: string;
  uses: number;
};

/** As organiser_ticket_setup returns them. */
export type SavedType = {
  id: string;
  name: string;
  price_kobo: number;
  early_price_kobo: number | null;
  early_until: string | null;
  places: number;
  perks: string | null;
  sold: number;
};
export type SavedPromo = {
  id: string;
  code: string;
  percent_off: number;
  max_uses: number | null;
  ends_at: string | null;
  uses: number;
};
export type TypePayload = Omit<SavedType, "id" | "sold"> & { id?: string };
export type PromoPayload = Omit<SavedPromo, "id" | "uses"> & { id?: string };

export const blankType = (key: string): TypeRow => ({
  key,
  name: "",
  price: "",
  places: "",
  perks: "",
  earlyPrice: "",
  earlyUntil: "",
  sold: 0,
});
export const blankPromo = (key: string): PromoRow => ({
  key,
  code: "",
  percent: "",
  maxUses: "",
  endsAt: "",
  uses: 0,
});

export const typeRows = (saved: SavedType[]): TypeRow[] =>
  saved.map((t) => ({
    key: t.id,
    id: t.id,
    name: t.name,
    price: String(t.price_kobo / 100),
    places: String(t.places),
    perks: t.perks ?? "",
    earlyPrice: t.early_price_kobo ? String(t.early_price_kobo / 100) : "",
    earlyUntil: toLocal(t.early_until),
    sold: t.sold,
  }));
export const promoRows = (saved: SavedPromo[]): PromoRow[] =>
  saved.map((p) => ({
    key: p.id,
    id: p.id,
    code: p.code,
    percent: String(p.percent_off),
    maxUses: p.max_uses ? String(p.max_uses) : "",
    endsAt: toLocal(p.ends_at),
    uses: p.uses,
  }));

const whole = (v: string, min: number, max: number) =>
  /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max;

/** The array for save_ticket_types, or null if something needs fixing. */
export function typesPayload(rows: TypeRow[], startsAt: string): TypePayload[] | null {
  if (rows.length < 1 || rows.length > 5) return null;
  const out: TypePayload[] = [];
  for (const r of rows) {
    const name = r.name.trim();
    const perks = r.perks.trim();
    const early = r.earlyPrice !== "" || r.earlyUntil !== "";
    if (!name || name.length > 40 || perks.length > 120) return null;
    if (!whole(r.price, 500, 1_000_000) || !whole(r.places, 1, 10_000)) return null;
    if (
      early &&
      (!whole(r.earlyPrice, 500, Number(r.price) - 1) ||
        !r.earlyUntil ||
        Date.parse(toIso(r.earlyUntil)) > Date.parse(startsAt))
    )
      return null;
    out.push({
      ...(r.id && { id: r.id }),
      name,
      price_kobo: Number(r.price) * 100,
      early_price_kobo: early ? Number(r.earlyPrice) * 100 : null,
      early_until: early ? toIso(r.earlyUntil) : null,
      places: Number(r.places),
      perks: perks || null,
    });
  }
  return out;
}

/** The array for save_promos, or null. A saved code that was removed and typed again keeps its row. */
export function promosPayload(
  rows: PromoRow[],
  saved: { id: string; code: string }[] = [],
): PromoPayload[] | null {
  if (rows.length > 20) return null;
  const kept = new Set(rows.map((r) => r.id));
  const codes = new Set<string>();
  const out: PromoPayload[] = [];
  for (const r of rows) {
    const code = r.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,16}$/.test(code) || codes.has(code)) return null;
    if (!whole(r.percent, 5, 90) || (r.maxUses !== "" && !whole(r.maxUses, 1, 10_000))) return null;
    codes.add(code);
    const id = r.id ?? saved.find((s) => s.code === code && !kept.has(s.id))?.id;
    out.push({
      ...(id && { id }),
      code,
      percent_off: Number(r.percent),
      max_uses: r.maxUses ? Number(r.maxUses) : null,
      ends_at: r.endsAt ? toIso(r.endsAt) : null,
    });
  }
  return out;
}

/** The price the event lists with: its cheapest regular (not early-bird) ticket, in naira. */
export const lowestNaira = (rows: TypeRow[]): number | null => {
  const prices = rows.map((r) => Number(r.price)).filter((n) => n > 0);
  return prices.length ? Math.min(...prices) : null;
};

/** Which message (studio.tickets.errors) a refusal from save_ticket_types or save_promos gets. */
export function ticketError(code: string | undefined, message: string) {
  if (code === "P0002") return message.includes("not on sale") ? "closed" : "gone";
  if (code === "23514") return "check";
  if (code !== "P0001") return "failed";
  if (message.includes("payouts")) return "needPayouts";
  if (message.includes("price")) return "priceLocked";
  if (message.includes("removed")) return "soldType";
  return message.includes("places") ? "places" : "failed";
}

export type TicketStatus = "ready" | "no-payouts" | "off" | "error";
export type TicketSetup = {
  types: SavedType[];
  promos: SavedPromo[];
  /** Whether the event's organiser has a bank account for the money. */
  payouts_ready?: boolean;
};
/** What to do with Amor tickets on save: set them, or (sell false) take them off. */
export type TicketPlan = { sell: boolean; types: TypePayload[]; promos: PromoPayload[] };

/** PostgREST's and Postgres's "no such function": the database doesn't have organiser tickets yet. */
const missingFunction = (code?: string) => code === "PGRST202" || code === "42883";

/**
 * From my_payouts, and organiser_ticket_setup asked about an event that doesn't exist (so it should answer
 * "not your event"). "off" only when a function is missing: anything else is an error, never "no tickets".
 */
export function ticketStatus(
  payouts: { error: { code?: string } | null; saved: boolean },
  probe: { code?: string } | null,
): TicketStatus {
  if (missingFunction(payouts.error?.code) || missingFunction(probe?.code)) return "off";
  if (payouts.error || probe?.code !== "42501") return "error";
  return payouts.saved ? "ready" : "no-payouts";
}

/** Opening the event sheet. `failed`: we don't know what the event sells, so an edit mustn't be saved. */
export async function loadTickets(
  api: {
    status: () => Promise<TicketStatus>;
    setup: (eventId: string) => Promise<TicketSetup | null>;
  },
  eventId?: string,
): Promise<{ status: TicketStatus; setup: TicketSetup | null; failed: boolean }> {
  try {
    const status = await api.status();
    const wanted = !!eventId && status !== "off" && status !== "error";
    const setup = wanted ? await api.setup(eventId) : null;
    return { status, setup, failed: status === "error" || (wanted && !setup) };
  } catch {
    return { status: "error", setup: null, failed: true };
  }
}

/** `touched`: the event has saved tickets or codes, or this sheet has already tried to save some. */
export function ticketPlan(
  selling: boolean,
  touched: boolean,
  types: TypePayload[],
  promos: PromoPayload[],
): TicketPlan | undefined {
  if (selling) return { sell: true, types, promos };
  return touched ? { sell: false, types: [], promos: [] } : undefined;
}

/** Types, then codes; says which of the two didn't save. */
export async function saveEventTickets(
  api: {
    saveTypes: (eventId: string, types: TypePayload[]) => Promise<{ error?: string }>;
    savePromos: (eventId: string, promos: PromoPayload[]) => Promise<{ error?: string }>;
  },
  eventId: string,
  plan: TicketPlan,
): Promise<{ error?: string; part?: "types" | "promos" }> {
  let part: "types" | "promos" = "types";
  try {
    let r = await api.saveTypes(eventId, plan.types);
    if (!r.error) {
      part = "promos";
      r = await api.savePromos(eventId, plan.promos);
    }
    return r.error ? { error: r.error, part } : {};
  } catch {
    return { error: "", part };
  }
}

/** A saved link as the sheet opens it: the What's on link Amor filled in isn't the organiser's own. */
export const shownLink = (link: string, ours: string) => (link === ours ? "" : link);

/** Selling makes the link optional, and the browser rejects a bare "https://": start it empty. */
export const linkOnMode = (link: string, selling: boolean) =>
  selling && link === "https://" ? "" : link;
