"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { paystack } from "@/lib/payments/paystack";
import { appUrl } from "@/lib/site/urls";
import { createServerClient } from "@/lib/supabase/server";
import { checkoutError, normalisePromo } from "./buy";
import { loadMyEventTickets } from "./data";
import type { EventBuyActions, EventOrder, MyEventTicket } from "./types";

const B = app.events.buy;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFERENCE = /^amor_[0-9a-f]{32}$/;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/sign-in");
  return { supabase, email: typeof claims.email === "string" ? claims.email : null };
}

const MESSAGES = {
  promo: B.promoWrong,
  soldOut: B.justSoldOut,
  notOnSale: B.notOnSale,
  own: B.own,
  alreadyHave: B.alreadyHave,
  cantBuy: app.mixers.cantBuy,
  failed: app.mixers.failed,
} as const;

/**
 * Holds a place (15 minutes) and starts the Paystack payment. The whole amount goes to Amor's balance: Amor pays
 * the organiser their share (the price less Amor's 10%) 24 hours after the event. Returns the order to show before
 * Paystack's page. The amounts all come from the database.
 */
export async function startEventCheckout(
  typeId: string,
  promo: string,
): ReturnType<EventBuyActions["checkout"]> {
  if (!UUID.test(typeId)) return { error: MESSAGES.failed };
  const code = normalisePromo(String(promo ?? ""));
  if (code === null) return { error: B.promoWrong, promoError: true };
  const { supabase, email } = await member();
  if (!email) return { error: app.mixers.needEmail };
  const { data, error } = await supabase.rpc("start_event_checkout", {
    p_type: typeId,
    p_promo: code || null,
  });
  if (error) {
    const why = checkoutError(error.code, error.message ?? "");
    return {
      error: MESSAGES[why],
      ...(why === "promo" && { promoError: true as const }),
      ...(why === "soldOut" && { soldOut: true as const }),
    };
  }
  const row = (
    (data ?? []) as {
      reference: string;
      ticket_id: string;
      price_kobo: number;
      fee_kobo: number;
      amount_kobo: number;
      subaccount: string | null;
      amor_charge_kobo: number | null;
    }[]
  )[0];
  if (!row) return { error: MESSAGES.failed };
  const eventId = (await loadMyEventTickets(supabase).catch(() => [])).find(
    (t) => t.id === row.ticket_id,
  )?.eventId;
  try {
    const { authorizationUrl } = await paystack().initialize({
      email,
      amountKobo: row.amount_kobo,
      reference: row.reference,
      callbackUrl: appUrl(
        eventId ? `/events/${eventId}?paid=${row.reference}` : "/settings/purchases",
      ),
      // Only a database from before payouts moved to after the event still names a subaccount: then the
      // payment is split as it was, since that database can't pay the organiser later.
      ...(row.subaccount && row.amor_charge_kobo != null
        ? { split: { subaccount: row.subaccount, chargeKobo: row.amor_charge_kobo } }
        : {}),
    });
    const order: EventOrder = {
      reference: row.reference,
      url: authorizationUrl,
      priceKobo: row.price_kobo,
      feeKobo: row.fee_kobo,
      amountKobo: row.amount_kobo,
      promo: code || null,
    };
    return { order };
  } catch (e) {
    console.error(`event checkout: ${(e as Error).message}`);
    await supabase.rpc("release_hold", { p_reference: row.reference });
    return { error: app.mixers.paystackDown };
  }
}

/** "Change": the member went back before paying, so the place is freed now. */
export async function releaseEventHold(reference: string): Promise<void> {
  if (!REFERENCE.test(reference)) return;
  const { supabase } = await member();
  await supabase.rpc("release_hold", { p_reference: reference });
}

/** My ticket for an event, once it's no longer only held (paid, refunded or removed). */
export async function eventTicketAction(eventId: string): Promise<MyEventTicket | null> {
  if (!UUID.test(eventId)) return null;
  const { supabase } = await member();
  return (
    (await loadMyEventTickets(supabase)).find(
      (t) => t.eventId === eventId && t.status !== "held",
    ) ?? null
  );
}

/** A holder asks for their money back after a date, time or venue change. */
export async function eventChangeRefundAction(ticketId: string): Promise<{ error?: string }> {
  if (!UUID.test(ticketId)) return { error: MESSAGES.failed };
  const { supabase } = await member();
  const { error } = await supabase.rpc("request_event_change_refund", { p_ticket: ticketId });
  return error ? { error: app.mixers.notNow } : {};
}
