"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { missingFunction, normalisePromo } from "@/lib/events/buy";
import { notify } from "@/lib/push/notify";
import { REASONS, type ReportState } from "@/lib/safety/reasons";
import { appUrl } from "@/lib/site/urls";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { paystack } from "./paystack";
import {
  PAY_TOKEN,
  createError,
  startError,
  toChatPayRequest,
  toMyPayRequest,
  validPayerEmail,
  type MyPayRequest,
  type PayKind,
  type PayStatus,
} from "./pay-for-me-core";

const F = app.payForMe;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in");
  return supabase;
}
type Client = Awaited<ReturnType<typeof member>>;

/** Tell the match (by push, if their Messages notifications are on) that they've been asked, in their chat. */
async function tellMatch(supabase: Client, matchId: string) {
  const admin = createAdminClient();
  if (!admin) return;
  const [{ data: m }, { data: rows }] = await Promise.all([
    admin.from("matches").select("user_a, user_b").eq("id", matchId).maybeSingle(),
    supabase.rpc("chat_pay_requests", { p_match: matchId }),
  ]);
  const card = ((rows ?? []) as Record<string, unknown>[])
    .map(toChatPayRequest)
    .filter((r) => r.mine && r.status === "open")
    .at(-1);
  const { data: claims } = await supabase.auth.getClaims();
  const me = claims?.claims?.sub;
  const pair = m as { user_a: string; user_b: string } | null;
  if (!pair || !card || !me) return;
  const other = pair.user_a === me ? pair.user_b : pair.user_a;
  const P = app.push.payRequest;
  await notify(other, "pay_request", {
    title: P.title.replace("{name}", card.firstName),
    body: P.body
      .replace("{ticket}", card.ticketName)
      .replace("{event}", card.eventName)
      .replace("{name}", card.firstName),
    url: `/chats/${matchId}`,
  });
}

async function mine(supabase: Client, id: string): Promise<MyPayRequest | null> {
  const { data } = await supabase.rpc("my_pay_requests");
  return (
    ((data ?? []) as Record<string, unknown>[]).map(toMyPayRequest).find((r) => r.id === id) ?? null
  );
}

export type CreatePayResult = {
  request?: MyPayRequest;
  error?: string;
  promoError?: true;
  soldOut?: true;
};

/** Hold the ticket for 24 hours (never past the start) and make a link; with a match, send it to them too. */
export async function createPayRequestAction(
  kind: PayKind,
  typeId: string,
  promo: string,
  matchId: string | null = null,
): Promise<CreatePayResult> {
  if ((kind !== "event" && kind !== "mixer") || !UUID.test(typeId))
    return { error: F.errors.failed };
  if (matchId !== null && !UUID.test(matchId)) return { error: F.errors.failed };
  const code = kind === "event" ? normalisePromo(String(promo ?? "")) : "";
  if (code === null) return { error: F.errors.promo, promoError: true };
  const supabase = await member();
  const { data, error } = await supabase.rpc("create_pay_request", {
    p_kind: kind,
    p_type_or_class: typeId,
    p_promo: code || null,
    p_match: matchId,
  });
  if (error) {
    const why = missingFunction(error.code)
      ? "failed"
      : createError(error.code, error.message ?? "");
    return {
      error: F.errors[why],
      ...(why === "promo" && { promoError: true as const }),
      ...(why === "soldOut" && { soldOut: true as const }),
    };
  }
  const { data: rows } = await supabase.rpc("my_pay_requests");
  const request = ((rows ?? []) as Record<string, unknown>[])
    .map(toMyPayRequest)
    .find((r) => r.token === data);
  if (!request) return { error: F.errors.failed };
  if (matchId) await tellMatch(supabase, matchId).catch(() => {});
  return { request };
}

/** Send an open request to one of my matches (a card in our chat, and a push). */
export async function sendPayRequestAction(
  id: string,
  matchId: string,
): Promise<{ request?: MyPayRequest; error?: string }> {
  if (!UUID.test(id) || !UUID.test(matchId)) return { error: F.errors.failed };
  const supabase = await member();
  const { error } = await supabase.rpc("send_pay_request", { p_id: id, p_match: matchId });
  if (error) return { error: F.errors[createError(error.code, error.message ?? "")] };
  await tellMatch(supabase, matchId).catch(() => {});
  return { request: (await mine(supabase, id)) ?? undefined };
}

/** I copied or shared the link: it keeps working even if the match it went to ends. */
export async function sharePayRequestAction(id: string): Promise<void> {
  if (!UUID.test(id)) return;
  const supabase = await member();
  await supabase.rpc("share_pay_request", { p_id: id });
}

export async function cancelPayRequestAction(id: string): Promise<{ error?: string }> {
  if (!UUID.test(id)) return { error: F.errors.failed };
  const supabase = await member();
  const { error } = await supabase.rpc("cancel_pay_request", { p_id: id });
  return error ? { error: F.errors.failed } : {};
}

/** My chats, to send a request to (people who deleted their account left). */
export async function payMatchesAction(): Promise<{ matchId: string; name: string }[]> {
  const supabase = await member();
  const { data, error } = await supabase.rpc("my_chats");
  if (error) return [];
  return ((data ?? []) as { match_id: string; first_name: string | null; deleted: boolean }[])
    .filter((c) => !c.deleted && c.first_name)
    .map((c) => ({ matchId: c.match_id, name: c.first_name! }));
}

/**
 * The link page (anyone, signed out included): record the payment for the member's held ticket and open Paystack.
 * The whole amount goes to Amor's balance, as for any ticket (Amor pays an organiser their share after the event;
 * only a database from before that change still names a subaccount to split to). The payer's email goes to
 * Paystack; Amor keeps a hash.
 */
export async function startPayRequestAction(
  token: string,
  email: string,
): Promise<{ url?: string; error?: string; ended?: true }> {
  if (!PAY_TOKEN.test(token)) return { error: F.page.ended, ended: true };
  const address = String(email ?? "").trim();
  if (!validPayerEmail(address)) return { error: F.page.badEmail };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("start_pay_request_checkout", {
    p_token: token,
    p_email: address,
  });
  if (error) {
    const why = startError(error.code);
    if (why === "ended") return { error: F.page.ended, ended: true };
    return { error: why === "failed" ? F.errors.failed : F.page[why] };
  }
  const row = (
    (data ?? []) as {
      reference: string;
      amount_kobo: number;
      subaccount: string | null;
      amor_charge_kobo: number | null;
    }[]
  )[0];
  if (!row) return { error: F.errors.failed };
  try {
    const { authorizationUrl } = await paystack().initialize({
      email: address,
      amountKobo: row.amount_kobo,
      reference: row.reference,
      callbackUrl: appUrl(`/pay/${token}?paid=1`),
      ...(row.subaccount && row.amor_charge_kobo != null
        ? { split: { subaccount: row.subaccount, chargeKobo: row.amor_charge_kobo } }
        : {}),
    });
    return { url: authorizationUrl };
  } catch (e) {
    console.error(`pay for me: ${(e as Error).message}`);
    return { error: F.page.paystackDown };
  }
}

/** The link page, back from Paystack: has the payment landed? */
export async function payRequestStatusAction(token: string): Promise<PayStatus | null> {
  if (!PAY_TOKEN.test(token)) return null;
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("pay_request_view", { p_token: token });
  return ((data ?? []) as { status: PayStatus }[])[0]?.status ?? null;
}

/** The person asked reports the request from the chat card (staff see which request; blocks unless unticked). */
export async function reportPayRequestAction(
  id: string,
  _prev: ReportState,
  form: FormData,
): Promise<ReportState> {
  const S = app.safety;
  const reason = String(form.get("reason") ?? "");
  const note = String(form.get("note") ?? "").trim();
  const alsoBlock = form.get("alsoBlock") === "on";
  if (!UUID.test(id)) return { error: S.failed };
  if (!(REASONS as readonly string[]).includes(reason)) return { error: S.needReason };
  if (note.length > 500) return { error: S.failed };
  const supabase = await member();
  const { data: reportId, error } = await supabase.rpc("report_pay_request", {
    p_id: id,
    p_reason: reason,
    p_note: note || null,
    p_block: alsoBlock,
  });
  if (error) {
    if (error.code === "P0001") return { error: S.tooMany };
    console.error(`pay for me: report not saved (${error.code})`);
    return { error: S.failed };
  }
  const urgent = reason === "underage" || reason === "danger";
  if (urgent && reportId) {
    // As for any urgent report: moderators and admins hear at once.
    const admin = createAdminClient();
    const { data: staff } = admin ? await admin.rpc("staff_to_alert") : { data: null };
    await Promise.all(
      ((staff ?? []) as { user_id: string }[]).map((s) =>
        notify(s.user_id, "urgent_report", {
          title: app.push.urgent.title,
          body: app.push.urgent.body,
          url: `/moderation/reports/${reportId as string}`,
        }),
      ),
    ).catch(() => {});
  }
  return { sent: urgent ? "urgent" : "normal", blocked: alsoBlock };
}
