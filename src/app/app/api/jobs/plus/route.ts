import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { jobAllowed } from "@/lib/jobs/secret";
import { naira } from "@/lib/mixers/types";
import { paystack } from "@/lib/payments/paystack";
import { serverApply } from "@/lib/payments/server";
import { runPlusJob, type PlusPush, type Renewal } from "@/lib/plus/job";
import { notify, type NotifyKind } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";

const KINDS: Record<string, { kind: NotifyKind; copy: { title: string; body: string } }> = {
  heads_up: { kind: "plus_heads_up", copy: app.push.plus.headsUp },
  reminder_3d: { kind: "plus_reminder", copy: app.push.plus.reminder },
  reminder_1d: { kind: "plus_reminder", copy: app.push.plus.reminder },
  renewal_failed: { kind: "plus_failed", copy: app.push.plus.failed },
  lapsed: { kind: "plus_lapsed", copy: app.push.plus.lapsed },
};

/**
 * Hourly: charges saved cards whose Plus month has ended (each renewal verified with Paystack and applied exactly
 * once), starts the 3 days' grace for refused cards, lapses Plus after grace, and sends Plus pushes once each.
 * Called with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });
  const price = Number((await admin.rpc("plus_price")).data ?? 0);
  const amount = naira(Number((await admin.rpc("checkout_amount", { p_price: price })).data ?? 0));
  try {
    const result = await runPlusJob({
      renewalsDue: async () => {
        const { data, error } = await admin.rpc("plus_renewals_due");
        if (error) throw new Error(`plus_renewals_due: ${error.code}`);
        return ((data ?? []) as Record<string, unknown>[]).map((r): Renewal => ({
          userId: String(r.user_id),
          reference: String(r.reference),
          authorizationCode: String(r.authorization_code),
          email: String(r.email),
          amountKobo: Number(r.amount_kobo),
        }));
      },
      charge: (r) =>
        paystack().chargeAuthorization({
          authorizationCode: r.authorizationCode,
          email: r.email,
          amountKobo: r.amountKobo,
          reference: r.reference,
        }),
      applyVerified: serverApply(admin),
      failed: async (ref) => {
        const { error } = await admin.rpc("plus_renewal_failed", { p_reference: ref });
        if (error) throw new Error(`plus_renewal_failed: ${error.code}`);
      },
      tick: async () => {
        const { data, error } = await admin.rpc("plus_tick");
        if (error) throw new Error(`plus_tick: ${error.code}`);
        return ((data ?? []) as { user_id: string; kind: string; ref: string }[]).map((t) => ({
          userId: t.user_id,
          kind: t.kind,
          ref: t.ref,
        }));
      },
      push: async (p: PlusPush) => {
        const k = KINDS[p.kind];
        if (!k) return;
        // Plus pushes carry the period's end date in their ref ("plus:<end>").
        const end = p.ref.startsWith("plus:") ? new Date(p.ref.slice(5)) : null;
        const date = end && !Number.isNaN(end.getTime()) ? lagosLabel(end.toISOString()) : "";
        await notify(p.userId, k.kind, {
          title: k.copy.title,
          body: k.copy.body.replace("{date}", date).replace("{amount}", amount),
          url: "/plus",
        });
      },
    });
    return Response.json(result);
  } catch (e) {
    console.error(`plus job: ${(e as Error).message}`);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
