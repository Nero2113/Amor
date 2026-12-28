import app from "@/content/app.json";
import { jobAllowed } from "@/lib/jobs/secret";
import { runMixerJob, type MixerPush } from "@/lib/mixers/job";
import { purgeDoorTries, releasePayouts } from "@/lib/organisers/release-server";
import { paystack } from "@/lib/payments/paystack";
import { markRefund, serverApply } from "@/lib/payments/server";
import { notify, type NotifyKind } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";

const KINDS: Record<string, { kind: NotifyKind; copy: { title: string; body: string } }> = {
  offer: { kind: "mixer_offer", copy: app.push.mixers.offer },
  offer_reminder: { kind: "mixer_offer_reminder", copy: app.push.mixers.offerReminder },
  sit: { kind: "mixer_sit", copy: app.push.mixers.sit },
  sit_yes: { kind: "mixer_sit_yes", copy: app.push.mixers.sitYes },
  changed: { kind: "mixer_changed", copy: app.push.mixers.changed },
  cancelled: { kind: "mixer_cancelled", copy: app.push.mixers.cancelled },
  day: { kind: "mixer_day", copy: app.push.mixers.day },
};

/** The most organiser_pushes_due() returns in one call. */
const PUSH_BATCH = 500;

/**
 * Every 5 minutes: moves holds and waitlist offers on, sends due mixer pushes (each once), re-checks
 * payments still waiting after 10 minutes with Paystack, sends queued refunds, tells followers about
 * organisers' new events, pays organisers 24 hours after their events (Paystack Transfer) and clears old
 * wrong-code tries at the door.
 * Called with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  if (!jobAllowed(request.headers.get("authorization"), process.env.CRON_SECRET))
    return Response.json({ error: "not allowed" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "not configured" }, { status: 503 });
  const names = new Map<string, string>();
  const rows = async <T>(fn: string): Promise<T[]> => {
    const { data, error } = await admin.rpc(fn);
    if (error) throw new Error(`${fn}: ${error.code}`);
    return (data ?? []) as T[];
  };
  try {
    const result = await runMixerJob({
      tick: async () => {
        const due = await rows<{ user_id: string; kind: string; ref: string; mixer_id: string }>(
          "mixer_tick",
        );
        const ids = [...new Set(due.map((d) => d.mixer_id))];
        if (ids.length) {
          const { data } = await admin.from("mixers").select("id, name").in("id", ids);
          for (const m of (data ?? []) as { id: string; name: string }[]) names.set(m.id, m.name);
        }
        return due.map((d) => ({
          userId: d.user_id,
          kind: d.kind,
          ref: d.ref,
          mixerId: d.mixer_id,
        }));
      },
      push: async (p: MixerPush) => {
        const k = KINDS[p.kind];
        if (!k) return;
        const mixer = names.get(p.mixerId) ?? "your mixer";
        await notify(p.userId, k.kind, {
          title: k.copy.title.replace("{mixer}", mixer),
          body: k.copy.body.replace("{mixer}", mixer),
          url: `/mixers/${p.mixerId}`,
        });
      },
      toReconcile: async () =>
        (await rows<{ reference: string }>("payments_to_reconcile")).map((r) => r.reference),
      applyVerified: serverApply(admin),
      refundsDue: async () =>
        (await rows<{ reference: string }>("refunds_due")).map((r) => r.reference),
      refund: (ref) => paystack().refund(ref),
      markRefund: (ref, state) => markRefund(admin, ref, state),
    });
    await tellFollowers(admin);
    // After refunds (above): money owed back to buyers never waits behind payouts. Neither step fails the job.
    const payouts = await releasePayouts(admin);
    await purgeDoorTries(admin);
    return Response.json({ ...result, payouts: payouts.sent });
  } catch (e) {
    console.error(`mixers job: ${(e as Error).message}`);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}

/** New events from organisers people follow. After the money, and never fails the job (including before
 *  organiser pages are in the database). */
async function tellFollowers(admin: NonNullable<ReturnType<typeof createAdminClient>>) {
  const copy = app.push.organiserEvent;
  // Claimed in batches, so the API's row cap can't lose any.
  for (;;) {
    const { data, error } = await admin.rpc("organiser_pushes_due");
    if (error) return console.error(`mixers job: organiser_pushes_due: ${error.code}`);
    const due = (data ?? []) as {
      user_id: string;
      event_id: string;
      event_name: string;
      organisation: string;
    }[];
    // notify() never throws.
    for (const d of due)
      await notify(d.user_id, "organiser_event", {
        title: copy.title
          .replace("{organisation}", () => d.organisation)
          .replace("{event}", () => d.event_name),
        body: copy.body,
        url: `/events/${d.event_id}`,
      });
    if (due.length < PUSH_BATCH) return;
  }
}
