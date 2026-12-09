import type { Verified } from "./paystack";

export type ApplyArgs = {
  reference: string;
  amountKobo: number;
  currency: string;
  paystackId: number;
  eventKey: string;
  /** The card Paystack can charge again (saved only for "renew automatically" payments). */
  authorization?: Verified["authorization"];
};
export type ApplyDeps = {
  verify: (reference: string) => Promise<Verified | null>;
  /** The database's apply_payment: 'issued' | 'duplicate' | 'mismatch' | 'late_refund' | 'unknown'. */
  apply: (args: ApplyArgs) => Promise<string>;
  onIssued: (reference: string) => Promise<void>;
};

/** Applies a payment only after Paystack's verify API says it succeeded, using Paystack's own amount and
 *  currency (never what a webhook or the browser claims). Returns the database's outcome, or 'not_paid'. */
export async function applyVerified(reference: string, eventKey: string, deps: ApplyDeps) {
  const v = await deps.verify(reference);
  if (!v || v.status !== "success") return "not_paid";
  const outcome = await deps.apply({
    reference,
    amountKobo: v.amountKobo,
    currency: v.currency,
    paystackId: v.id,
    eventKey,
    ...(v.authorization ? { authorization: v.authorization } : {}),
  });
  if (outcome === "issued") await deps.onIssued(reference);
  return outcome;
}
