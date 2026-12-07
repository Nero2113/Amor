export type MixerPush = { userId: string; kind: string; ref: string; mixerId: string };
export type MixerJobDeps = {
  tick: () => Promise<MixerPush[]>;
  push: (p: MixerPush) => Promise<void>;
  toReconcile: () => Promise<string[]>;
  applyVerified: (reference: string, eventKey: string) => Promise<string>;
  refundsDue: () => Promise<string[]>;
  refund: (reference: string) => Promise<{ ok: boolean }>;
  markRefund: (reference: string, state: "sent") => Promise<void>;
};

/** Every 5 minutes: due pushes (holds and offers are moved on by the database first), payments still waiting
 *  re-checked with Paystack, and refunds sent. One failure never stops the rest; it's retried next time. */
export async function runMixerJob(d: MixerJobDeps) {
  const out = { pushed: 0, reconciled: 0, refunds: 0 };
  for (const p of await d.tick()) {
    try {
      await d.push(p);
      out.pushed++;
    } catch (e) {
      console.error(`mixers job: a push wasn't sent (${(e as Error).message})`);
    }
  }
  // Refunds first: money owed never waits behind re-checks.
  for (const ref of await d.refundsDue()) {
    try {
      if ((await d.refund(ref)).ok) {
        await d.markRefund(ref, "sent");
        out.refunds++;
      }
    } catch (e) {
      console.error(`mixers job: refund not sent for ${ref} (${(e as Error).message})`);
    }
  }
  for (const ref of await d.toReconcile()) {
    try {
      if ((await d.applyVerified(ref, `reconcile:${ref}`)) === "issued") out.reconciled++;
    } catch (e) {
      console.error(`mixers job: a payment couldn't be checked (${(e as Error).message})`);
    }
  }
  return out;
}
