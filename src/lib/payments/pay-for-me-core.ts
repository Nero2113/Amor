/**
 * Pay for me: pure helpers shared by the server actions, the pages and the components. The database
 * (create_pay_request, start_pay_request_checkout, apply_payment) decides everything; these only shape what it says.
 */

export type PayKind = "event" | "mixer";
export type PayStatus = "open" | "paid" | "cancelled" | "expired";

/** One of my open requests (my_pay_requests): its link, and who it was sent to in a chat, if anyone. */
export type MyPayRequest = {
  id: string;
  token: string;
  kind: PayKind;
  targetId: string;
  typeId: string;
  ticketName: string;
  amountKobo: number;
  expiresAt: string;
  shared: boolean;
  askedName: string | null;
};

/** A request sent in a chat (chat_pay_requests), from either side. */
export type ChatPayRequest = {
  id: string;
  token: string;
  mine: boolean;
  firstName: string;
  eventName: string;
  startsAt: string;
  venue: string;
  ticketName: string;
  amountKobo: number;
  status: PayStatus;
  kind: PayKind;
  targetId: string;
};

/** The link page (pay_request_view): only what the payer needs. */
export type PayView = {
  eventName: string;
  startsAt: string;
  venue: string;
  firstName: string;
  ticketName: string;
  priceKobo: number;
  feeKobo: number;
  amountKobo: number;
  status: PayStatus;
};

export type CreateError =
  | "promo"
  | "soldOut"
  | "notOnSale"
  | "own"
  | "limit"
  | "plusFirst"
  | "alreadyHave"
  | "notMatch"
  | "cantBuy"
  | "failed";

/** Which message a refusal from create_pay_request (or send_pay_request) gets. */
export function createError(code: string | undefined, message: string): CreateError {
  if (code === "P0003") return "promo";
  if (code === "P0002") return message.includes("full") ? "soldOut" : "notOnSale";
  if (code === "P0001") {
    if (message.includes("own")) return "own";
    if (message.includes("week")) return "limit";
    if (message.includes("Plus")) return "plusFirst";
    return "alreadyHave";
  }
  if (code === "42501") return message.includes("match") ? "notMatch" : "cantBuy";
  return "failed";
}

export type StartError = "badEmail" | "ended" | "slowDown" | "failed";

/** Which message a refusal from start_pay_request_checkout gets (no such function yet: the request can't exist). */
export function startError(code: string | undefined): StartError {
  if (code === "23514") return "badEmail";
  if (code === "P0002" || code === "PGRST202" || code === "42883") return "ended";
  if (code === "P0004") return "slowDown";
  return "failed";
}

export const shareMessage = (
  template: string,
  p: { ticket: string; event: string; link: string },
) => template.replace("{ticket}", p.ticket).replace("{event}", p.event).replace("{link}", p.link);

export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Paystack needs an email for its receipt (the database checks it again). */
export function validPayerEmail(raw: string) {
  const email = raw.trim();
  return email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

/** A link token: 64 hex characters. */
export const PAY_TOKEN = /^[0-9a-f]{64}$/;

const s = (v: unknown) => String(v ?? "");

export const toMyPayRequest = (r: Record<string, unknown>): MyPayRequest => ({
  id: s(r.id),
  token: s(r.token),
  kind: r.kind as PayKind,
  targetId: s(r.target_id),
  typeId: s(r.type_id),
  ticketName: s(r.ticket_name),
  amountKobo: Number(r.amount_kobo),
  expiresAt: s(r.expires_at),
  shared: !!r.shared,
  askedName: r.asked_name == null ? null : s(r.asked_name),
});

export const toChatPayRequest = (r: Record<string, unknown>): ChatPayRequest => ({
  id: s(r.id),
  token: s(r.token),
  mine: !!r.mine,
  firstName: s(r.first_name),
  eventName: s(r.event_name),
  startsAt: s(r.starts_at),
  venue: s(r.venue),
  ticketName: s(r.ticket_name),
  amountKobo: Number(r.amount_kobo),
  status: r.status as PayStatus,
  kind: r.kind as PayKind,
  targetId: s(r.target_id),
});

export const toPayView = (r: Record<string, unknown>): PayView => ({
  eventName: s(r.event_name),
  startsAt: s(r.starts_at),
  venue: s(r.venue),
  firstName: s(r.first_name),
  ticketName: s(r.ticket_name),
  priceKobo: Number(r.price_kobo),
  feeKobo: Number(r.fee_kobo),
  amountKobo: Number(r.amount_kobo),
  status: r.status as PayStatus,
});
