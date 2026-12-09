"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { paystack } from "@/lib/payments/paystack";
import { appUrl } from "@/lib/site/urls";
import { createServerClient } from "@/lib/supabase/server";
import { loadGuests, loadMyTickets, loadSitRequests } from "./data";
import type { Guest, MyTicket, Purchase, Result, SitRequest } from "./types";

const M = app.mixers;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/sign-in");
  return { supabase, email: typeof claims.email === "string" ? claims.email : null };
}
const said = (error: { code?: string } | null, fallback = M.failed): Result =>
  error ? { error: error.code === "P0001" || error.code === "P0002" ? M.notNow : fallback } : {};

/** Holds a place and opens Paystack's checkout. A full class answers `full` (join the waitlist). */
export async function checkoutAction(
  classId: string,
): Promise<{ url?: string; full?: true; error?: string }> {
  if (!UUID.test(classId)) return { error: M.failed };
  const { supabase, email } = await member();
  if (!email) return { error: M.needEmail };
  const { data, error } = await supabase.rpc("start_checkout", { p_class: classId });
  if (error) {
    if (error.code === "P0002") return { full: true };
    if (error.code === "P0001") return { error: M.alreadyHave };
    if (error.code === "42501") return { error: M.cantBuy };
    return { error: M.failed };
  }
  const row = ((data ?? []) as { reference: string; ticket_id: string; amount_kobo: number }[])[0];
  if (!row) return { error: M.failed };
  const { data: t } = await supabase.rpc("my_tickets");
  const mixerId = ((t ?? []) as { ticket_id: string; mixer_id: string }[]).find(
    (x) => x.ticket_id === row.ticket_id,
  )?.mixer_id;
  try {
    const { authorizationUrl } = await paystack().initialize({
      email,
      amountKobo: row.amount_kobo,
      reference: row.reference,
      callbackUrl: appUrl(`/mixers/${mixerId}?paid=${row.reference}`),
    });
    return { url: authorizationUrl };
  } catch (e) {
    console.error(`checkout: ${(e as Error).message}`);
    await supabase.rpc("release_hold", { p_reference: row.reference });
    return { error: M.paystackDown };
  }
}

export async function joinWaitlistAction(classId: string): Promise<Result> {
  if (!UUID.test(classId)) return { error: M.failed };
  const { supabase } = await member();
  return said((await supabase.rpc("join_waitlist", { p_class: classId })).error);
}
export async function leaveWaitlistAction(classId: string): Promise<Result> {
  if (!UUID.test(classId)) return { error: M.failed };
  const { supabase } = await member();
  return said((await supabase.rpc("leave_waitlist", { p_class: classId })).error);
}
export async function ticketAction(mixerId: string): Promise<MyTicket | null> {
  const { supabase } = await member();
  return (
    (await loadMyTickets(supabase)).find((t) => t.mixerId === mixerId && t.status !== "held") ??
    null
  );
}
export async function setShowToVipAction(ticketId: string, on: boolean): Promise<Result> {
  if (!UUID.test(ticketId)) return { error: M.failed };
  const { supabase } = await member();
  return said((await supabase.rpc("set_show_to_vip", { p_ticket: ticketId, p_on: !!on })).error);
}
export async function guestsAction(mixerId: string): Promise<Guest[]> {
  if (!UUID.test(mixerId)) return [];
  const { supabase } = await member();
  return loadGuests(supabase, mixerId);
}
export async function askToSitAction(mixerId: string, userId: string): Promise<Result> {
  if (!UUID.test(mixerId) || !UUID.test(userId)) return { error: M.failed };
  const { supabase } = await member();
  const { error } = await supabase.rpc("ask_to_sit", { p_mixer: mixerId, p_to: userId });
  if (error?.code === "P0001") return { error: M.vip.limit };
  return said(error);
}
export async function sitRequestsAction(mixerId: string): Promise<SitRequest[]> {
  if (!UUID.test(mixerId)) return [];
  const { supabase } = await member();
  return loadSitRequests(supabase, mixerId);
}
export async function answerSitAction(requestId: string, yes: boolean): Promise<Result> {
  if (!UUID.test(requestId)) return { error: M.failed };
  const { supabase } = await member();
  return said((await supabase.rpc("answer_sit", { p_request: requestId, p_yes: !!yes })).error);
}
export async function changeRefundAction(ticketId: string): Promise<Result> {
  if (!UUID.test(ticketId)) return { error: M.failed };
  const { supabase } = await member();
  return said((await supabase.rpc("request_change_refund", { p_ticket: ticketId })).error);
}

export async function paymentAction(
  reference: string,
): Promise<Purchase["status"] | "initiated" | null> {
  if (!/^amor_[0-9a-f]{32}$/.test(reference)) return null;
  const { supabase } = await member();
  const { data } = await supabase.rpc("my_purchases");
  const p = (
    (data ?? []) as { reference: string; status: Purchase["status"] | "initiated" }[]
  ).find((x) => x.reference === reference);
  return p?.status ?? null;
}
