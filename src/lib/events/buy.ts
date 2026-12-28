/**
 * Buying an organiser's ticket: pure helpers for the event page and its server actions. The database
 * (start_event_checkout, apply_payment) decides everything; these only shape what it says.
 */
import type { MyEventTicket, TicketOption } from "./types";

/** "" for no code, the code upper-cased, or null when it can't be a code (4–16 letters and numbers). */
export function normalisePromo(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  if (!code) return "";
  return /^[A-Z0-9]{4,16}$/.test(code) ? code : null;
}

export type CheckoutError =
  "promo" | "soldOut" | "notOnSale" | "own" | "alreadyHave" | "cantBuy" | "failed";

/** Which message a refusal from start_event_checkout gets (see event_checkout_hold for the codes). */
export function checkoutError(code: string | undefined, message: string): CheckoutError {
  if (code === "P0003") return "promo";
  if (code === "P0002") return message.includes("full") ? "soldOut" : "notOnSale";
  if (code === "P0001") return message.includes("own") ? "own" : "alreadyHave";
  if (code === "42501") return "cantBuy";
  return "failed";
}

/** Sales stop when the event starts (event_ticket_options lists types until it ends). */
export const salesOpen = (startsAt: string, now: string) => Date.parse(now) < Date.parse(startsAt);

/** PostgREST's and Postgres's "no such function": the database doesn't have organiser tickets yet. */
export const missingFunction = (code?: string) => code === "PGRST202" || code === "42883";

/** Rows from an organiser-ticket function, or null when the database doesn't have it yet. Other errors throw. */
export async function loadOptional<T>(
  call: () => PromiseLike<{ data: unknown; error: { code?: string } | null }>,
  map: (row: Record<string, unknown>) => T,
): Promise<T[] | null> {
  const { data, error } = await call();
  if (error) {
    if (missingFunction(error.code)) return null;
    throw new Error(`event tickets: ${error.code}`);
  }
  return ((data ?? []) as Record<string, unknown>[]).map(map);
}

const str = (v: unknown) => (v == null ? null : String(v));

export const toOption = (r: Record<string, unknown>): TicketOption => ({
  id: String(r.type_id),
  name: String(r.name),
  priceKobo: Number(r.price_kobo),
  regularPriceKobo: Number(r.regular_price_kobo),
  earlyUntil: str(r.early_until),
  amountKobo: Number(r.amount_kobo),
  perks: str(r.perks),
  placesLeft: Number(r.places_left),
  mine: !!r.mine,
});

export const toMyEventTicket = (r: Record<string, unknown>): MyEventTicket => ({
  id: String(r.ticket_id),
  eventId: String(r.event_id),
  eventName: String(r.event_name),
  venue: String(r.venue),
  area: String(r.area_name),
  startsAt: String(r.starts_at),
  endsAt: String(r.ends_at),
  eventStatus: r.event_status as MyEventTicket["eventStatus"],
  organisation: str(r.organisation),
  typeName: String(r.type_name),
  perks: str(r.perks),
  status: r.status as MyEventTicket["status"],
  heldUntil: str(r.held_until),
  qrToken: str(r.qr_token),
  scannedAt: str(r.scanned_at),
  changeRefundUntil: str(r.change_refund_until),
});
