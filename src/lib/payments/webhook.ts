import { validSignature } from "./signature";

export type WebhookDeps = {
  secret: string;
  applyVerified: (reference: string, eventKey: string) => Promise<string>;
  markRefund: (reference: string, state: "refunded" | "failed") => Promise<void>;
  /** An organiser payout's transfer: re-checked with Paystack's verify API, then recorded. */
  settlePayout: (reference: string) => Promise<string>;
};

/** Amor's payment references (anything else on the account is not ours to apply). */
const OURS = /^amor_[0-9a-f]{32}$/;
/** Amor's organiser payouts (release_event_payouts makes them). */
const PAYOUT = /^amor_payout_[0-9a-f-]{36}$/;

/** Handles one Paystack webhook; returns the HTTP status. Nothing is trusted without a valid signature, and
 *  a successful charge is still re-checked with Paystack before it counts. After a valid signature the answer
 *  is 200, so Paystack doesn't keep retrying events Amor has nothing to do with. */
export async function handleWebhook(rawBody: string, signature: string | null, deps: WebhookDeps) {
  if (!validSignature(rawBody, signature, deps.secret)) return 401;
  let body: { event?: string; data?: Record<string, unknown> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return 400;
  }
  const data = body.data ?? {};
  if (body.event === "charge.success") {
    const ref = String(data.reference ?? "");
    if (OURS.test(ref)) await deps.applyVerified(ref, `charge.success:${String(data.id ?? ref)}`);
  } else if (body.event === "refund.processed" || body.event === "refund.failed") {
    const tx = data.transaction as { reference?: string } | undefined;
    const ref = String(data.transaction_reference ?? tx?.reference ?? "");
    if (OURS.test(ref))
      await deps.markRefund(ref, body.event === "refund.processed" ? "refunded" : "failed");
  } else if (
    body.event === "transfer.success" ||
    body.event === "transfer.failed" ||
    body.event === "transfer.reversed"
  ) {
    // The event's name isn't trusted on its own: settlePayout asks Paystack what happened.
    const ref = String(data.reference ?? "");
    if (PAYOUT.test(ref)) await deps.settlePayout(ref);
  }
  return 200;
}
