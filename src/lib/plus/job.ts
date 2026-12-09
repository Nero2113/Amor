export type Renewal = {
  userId: string;
  reference: string;
  authorizationCode: string;
  email: string;
  amountKobo: number;
};
export type PlusPush = { userId: string; kind: string; ref: string };
export type PlusJobDeps = {
  renewalsDue: () => Promise<Renewal[]>;
  charge: (r: Renewal) => Promise<{ status: "success" | "failed" | "pending" }>;
  applyVerified: (reference: string, eventKey: string) => Promise<string>;
  /** Paystack refused the card: grace starts. */
  failed: (reference: string) => Promise<void>;
  tick: () => Promise<PlusPush[]>;
  push: (p: PlusPush) => Promise<void>;
};

/** Hourly: charge saved cards whose month has ended, apply what Paystack confirms (verify-then-apply, exactly
 *  once), start grace for refused cards, then send the Plus pushes that are due. A charge Paystack hasn't decided
 *  yet, or an error, is left to the reconcile job; it is never charged again meanwhile. */
export async function runPlusJob(d: PlusJobDeps) {
  const out = { charged: 0, failed: 0, pushed: 0 };
  for (const r of await d.renewalsDue()) {
    try {
      const { status } = await d.charge(r);
      if (status === "failed") {
        await d.failed(r.reference);
        out.failed++;
      } else if ((await d.applyVerified(r.reference, `renewal:${r.reference}`)) === "issued") {
        out.charged++;
      }
    } catch (e) {
      console.error(`plus job: renewal ${r.reference} not settled (${(e as Error).message})`);
    }
  }
  for (const p of await d.tick()) {
    try {
      await d.push(p);
      out.pushed++;
    } catch (e) {
      console.error(`plus job: a push wasn't sent (${(e as Error).message})`);
    }
  }
  return out;
}
