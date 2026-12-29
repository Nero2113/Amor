import "server-only";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import type { createAdminClient } from "@/lib/supabase/admin";
import { applyVerified, type ApplyDeps } from "./apply";
import { paystack } from "./paystack";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** applyVerified wired to Paystack, the database (service role) and the "You're going!" push. */
export function serverApply(admin: Admin) {
  const deps: ApplyDeps = {
    verify: (ref) => paystack().verify(ref),
    apply: async (a) => {
      const { data, error } = await admin.rpc("apply_payment", {
        p_reference: a.reference,
        p_amount: a.amountKobo,
        p_currency: a.currency,
        p_paystack_id: a.paystackId,
        p_event_key: a.eventKey,
        p_authorization: a.authorization
          ? {
              authorization_code: a.authorization.code,
              reusable: a.authorization.reusable,
              last4: a.authorization.last4,
              brand: a.authorization.brand,
              channel: a.authorization.channel,
            }
          : null,
      });
      if (error) throw new Error(`apply_payment: ${error.code}`);
      return String(data);
    },
    onIssued: async (ref) => {
      const { data } = await admin
        .from("payments")
        .select("user_id, kind, mixer_name, tickets(mixer_id)")
        .eq("reference", ref)
        .maybeSingle();
      const row = data as {
        user_id: string | null;
        kind: string;
        mixer_name: string;
        tickets: { mixer_id: string } | null;
      } | null;
      if (!row?.user_id) return;
      if (row.kind === "plus_month" || row.kind === "plus_renewal") {
        const renewed = row.kind === "plus_renewal";
        const c = renewed ? app.push.plus.renewed : app.push.plus.started;
        await notify(row.user_id, renewed ? "plus_renewed" : "plus_started", {
          ...c,
          url: "/plus",
        });
        return;
      }
      const t = app.push.mixers.ticket;
      let url = row.tickets ? `/mixers/${row.tickets.mixer_id}` : "/settings/purchases";
      if (row.kind === "event_ticket") {
        // An organiser's event (mixer_name holds its name): the ticket is on the event's page. Asked only for
        // these payments, so payments without the event-ticket columns never read them.
        const { data: e } = await admin
          .from("payments")
          .select("event_tickets(event_id)")
          .eq("reference", ref)
          .maybeSingle();
        const eventId = (e as { event_tickets: { event_id: string } | null } | null)?.event_tickets
          ?.event_id;
        if (eventId) url = `/events/${eventId}`;
      }
      await notify(row.user_id, "mixer_ticket", {
        title: t.title,
        body: t.body.replace("{mixer}", row.mixer_name),
        url,
      });
    },
  };
  return (reference: string, eventKey: string) => applyVerified(reference, eventKey, deps);
}

export async function markRefund(
  admin: Admin,
  reference: string,
  state: "sent" | "refunded" | "failed",
) {
  const { error } = await admin.rpc("mark_refund", { p_reference: reference, p_state: state });
  if (error) throw new Error(`mark_refund: ${error.code}`);
}
