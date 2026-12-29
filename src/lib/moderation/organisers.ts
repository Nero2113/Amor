"use server";

import { notify } from "@/lib/push/notify";
import { decisionPush } from "@/lib/studio/notice";
import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import type { AdminOrgEvent, Applicant, PayoutProblem } from "./organiser-types";

const G = app.moderation.organisers;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admins only (the database checks every call; anyone else gets not-found). */
export async function listOrganisersAction(): Promise<Applicant[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_organisers", { p_status: null });
  if (error) notFound();
  // Fails soft: before the database has this, the list shows without it.
  const payouts = await supabase.rpc("admin_payouts_ready");
  if (payouts.error) console.error(`organisers: admin_payouts_ready: ${payouts.error.code}`);
  const ready = payouts.error
    ? null
    : new Set(((payouts.data ?? []) as { user_id: string }[]).map((p) => p.user_id));
  return (
    (data ?? []) as {
      user_id: string;
      name: string;
      organisation: string;
      phone: string;
      link: string;
      note: string | null;
      status: Applicant["status"];
      reason: string | null;
    }[]
  ).map((r) => ({
    userId: r.user_id,
    name: r.name,
    organisation: r.organisation,
    phone: r.phone,
    link: r.link,
    note: r.note,
    status: r.status,
    reason: r.reason,
    payoutsReady: ready?.has(r.user_id),
  }));
}

export async function decideOrganiserAction(
  userId: string,
  approve: boolean,
  reason: string,
): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(userId)) return { error: G.failed };
  if (!approve && !reason.trim()) return { error: G.reason };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("admin_decide_organiser", {
    p_user: userId,
    p_approve: approve,
    p_reason: reason.trim() || null,
  });
  if (error) return { error: G.failed };
  await notify(
    userId,
    "organiser_decision",
    decisionPush(approve ? "approved" : "declined", reason.trim() || null),
  );
  return { ok: true };
}

export async function removeOrganiserAction(
  userId: string,
  reason: string,
): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(userId) || !reason.trim()) return { error: G.removeReason };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("admin_remove_organiser", {
    p_user: userId,
    p_reason: reason.trim(),
  });
  if (error) return { error: G.failed };
  await notify(userId, "organiser_decision", decisionPush("removed", reason.trim()));
  return { ok: true };
}

export async function organiserEventsAdminAction(userId: string): Promise<AdminOrgEvent[]> {
  if (!UUID.test(userId)) return [];
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_events", { p_organiser: userId });
  if (error) return [];
  return (
    (data ?? []) as {
      id: string;
      name: string;
      starts_at: string;
      status: string;
      checkins: number;
    }[]
  ).map((e) => ({
    id: e.id,
    name: e.name,
    startsAt: e.starts_at,
    status: e.status,
    checkins: e.checkins,
  }));
}

export async function removeCheckinsAction(
  eventId: string,
  reason: string,
): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(eventId) || !reason.trim()) return { error: G.removeCheckinsReason };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("admin_remove_checkins", {
    p_event: eventId,
    p_reason: reason.trim(),
  });
  return error ? { error: G.failed } : { ok: true };
}

/** Payouts staff need to look at. Empty until the database has payouts after the event. */
export async function payoutProblemsAction(): Promise<PayoutProblem[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_payout_problems");
  if (error) return [];
  return (
    (data ?? []) as {
      event_id: string | null;
      event_name: string;
      organisation: string | null;
      amount_kobo: number;
      status: PayoutProblem["status"];
      attempts: number;
      reference: string;
      reason: PayoutProblem["reason"];
      failure: string | null;
    }[]
  ).map((r) => ({
    eventId: r.event_id,
    eventName: r.event_name,
    organisation: r.organisation,
    amountKobo: r.amount_kobo,
    status: r.status,
    attempts: r.attempts,
    reference: r.reference,
    reason: r.reason,
    failure: r.failure,
  }));
}
