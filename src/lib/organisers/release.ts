import type { Paystack } from "@/lib/payments/paystack";

/**
 * Paying organisers after the event. The database decides what's due (24 hours after an event that wasn't cancelled
 * ends; one payout per event, reference amor_payout_<event id>) and when to try again; this sends the transfers and
 * records what Paystack says. Nothing is trusted as sent except Paystack's verify API (also for webhooks). A
 * retry reuses the reference, so Paystack never pays the same payout twice.
 */
export type PayoutRow = { reference: string; amountKobo: number; recipient: string };
export type PayoutStatus = "pending" | "sent" | "failed" | "reversed";
export type ReleaseDeps = {
  /** release_event_payouts(): new payouts, and failed ones to try again. */
  due: () => Promise<PayoutRow[]>;
  /** payouts_to_check(): pending ones Paystack hasn't answered about for 15 minutes. */
  toCheck: () => Promise<PayoutRow[]>;
  transfer: Paystack["transfer"];
  verify: Paystack["verifyTransfer"];
  /** mark_payout(): 'ok', 'unknown', 'mismatch' (another amount: not trusted) or 'ignored'. */
  mark: (
    reference: string,
    status: PayoutStatus,
    amountKobo: number | null,
    transferCode: string | null,
    /** Paystack's refusal message, kept for staff. */
    failure?: string,
  ) => Promise<string>;
  /** The transfer's narration. */
  reason: string;
};

/** Paystack's transfer status as Amor records it. */
export function payoutStatus(status: string): PayoutStatus {
  if (status === "success") return "sent";
  if (status === "reversed") return "reversed";
  if (["failed", "abandoned", "rejected", "blocked"].includes(status)) return "failed";
  return "pending";
}

type Deps = Pick<ReleaseDeps, "verify" | "mark">;

/** Records what Paystack's verify API says about a payout. "unknown" when Paystack has none. */
export async function settlePayout(reference: string, d: Deps): Promise<string> {
  const v = await d.verify(reference);
  if (!v) return "unknown";
  const r = await d.mark(reference, payoutStatus(v.status), v.amountKobo, v.transferCode ?? null);
  if (r === "mismatch") console.error(`payouts: Paystack's amount for ${reference} isn't Amor's`);
  return r;
}

async function send(row: PayoutRow, d: ReleaseDeps) {
  const r = await d.transfer({
    amountKobo: row.amountKobo,
    recipient: row.recipient,
    reference: row.reference,
    reason: d.reason,
  });
  if (r.accepted) {
    await d.mark(row.reference, "pending", row.amountKobo, r.transferCode ?? null);
    return true;
  }
  // Refused: but if Paystack already has this reference, what it says about it wins.
  if ((await settlePayout(row.reference, d)) === "unknown")
    await d.mark(row.reference, "failed", null, null, ...(r.message ? [r.message] : []));
  return false;
}

/** Every 5 minutes (the mixers job). One failure never stops the rest; the next run picks it up. */
export async function runPayoutRelease(d: ReleaseDeps) {
  const out = { sent: 0, checked: 0 };
  for (const row of await d.due()) {
    try {
      if (await send(row, d)) out.sent++;
    } catch (e) {
      // No answer: Paystack may have it. It stays pending and is checked in 15 minutes.
      console.error(`payouts: ${row.reference} not confirmed (${(e as Error).message})`);
    }
  }
  for (const row of await d.toCheck()) {
    try {
      out.checked++;
      if ((await settlePayout(row.reference, d)) === "unknown" && (await send(row, d))) out.sent++;
    } catch (e) {
      console.error(`payouts: ${row.reference} couldn't be checked (${(e as Error).message})`);
    }
  }
  return out;
}
