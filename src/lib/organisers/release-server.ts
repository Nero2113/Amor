import "server-only";
import app from "@/content/app.json";
import { paystack } from "@/lib/payments/paystack";
import type { createAdminClient } from "@/lib/supabase/admin";
import { runPayoutRelease, settlePayout, type PayoutRow, type ReleaseDeps } from "./release";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
const missing = (code?: string) => code === "PGRST202" || code === "42883";

/** The release wired to Paystack and the database (service role). */
export function payoutDeps(admin: Admin): ReleaseDeps {
  const rows = async (fn: string): Promise<PayoutRow[]> => {
    const { data, error } = await admin.rpc(fn);
    if (error) throw Object.assign(new Error(`${fn}: ${error.code}`), { code: error.code });
    return ((data ?? []) as { reference: string; amount_kobo: number; recipient: string }[]).map(
      (r) => ({ reference: r.reference, amountKobo: r.amount_kobo, recipient: r.recipient }),
    );
  };
  return {
    due: () => rows("release_event_payouts"),
    toCheck: () => rows("payouts_to_check"),
    transfer: (p) => paystack().transfer(p),
    verify: (ref) => paystack().verifyTransfer(ref),
    mark: async (ref, status, amount, code, failure) => {
      const { data, error } = await admin.rpc("mark_payout", {
        p_reference: ref,
        p_status: status,
        p_amount: amount,
        p_transfer_code: code,
        p_failure: failure ?? null,
      });
      if (error) throw new Error(`mark_payout: ${error.code}`);
      return String(data);
    },
    reason: app.studio.payouts.transferReason,
  };
}

/** A transfer webhook, re-checked with Paystack. */
export const settlePayoutFor = (admin: Admin) => (reference: string) =>
  settlePayout(reference, payoutDeps(admin));

/**
 * The job's payout step. Never fails the job: before the database has payouts (the live migration) it does
 * nothing, and anything else is retried on the next run.
 */
export async function releasePayouts(admin: Admin) {
  try {
    return await runPayoutRelease(payoutDeps(admin));
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (!missing(code)) console.error(`payouts: ${(e as Error).message}`);
    return { sent: 0, checked: 0 };
  }
}

/** Wrong-code tries at the door are kept a day. Never fails the job. */
export async function purgeDoorTries(admin: Admin) {
  try {
    const { error } = await admin.rpc("purge_door_tries");
    if (error && !missing(error.code)) console.error(`door tries: purge: ${error.code}`);
  } catch (e) {
    console.error(`door tries: purge: ${(e as Error).message}`);
  }
}
