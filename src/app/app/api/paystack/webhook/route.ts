import { settlePayoutFor } from "@/lib/organisers/release-server";
import { markRefund, serverApply } from "@/lib/payments/server";
import { handleWebhook } from "@/lib/payments/webhook";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Paystack's webhook (set this URL in Paystack's dashboard). Signed with our secret key; a successful
 * charge is re-checked with Paystack's verify API before the ticket is issued, exactly once; an organiser
 * payout's transfer result is re-checked with Paystack's transfer verify API before it's recorded.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });
  try {
    const status = await handleWebhook(raw, request.headers.get("x-paystack-signature"), {
      secret: process.env.PAYSTACK_SECRET_KEY?.trim() ?? "",
      applyVerified: serverApply(admin),
      markRefund: (ref, state) => markRefund(admin, ref, state),
      settlePayout: settlePayoutFor(admin),
    });
    return Response.json({ ok: status === 200 }, { status });
  } catch (e) {
    // Paystack retries on errors; the next delivery (or the reconcile job) finishes the work.
    console.error(`paystack webhook: ${(e as Error).message}`);
    return Response.json({ error: "try again" }, { status: 500 });
  }
}
