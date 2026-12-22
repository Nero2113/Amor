"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { createServerClient } from "@/lib/supabase/server";
import { loadDatePlan, loveLabels, toSpot } from "./data";
import { lagosLabel } from "./times";
import type { DateResult, DateTime, Spot } from "./types";

const D = app.dates;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fchats");
  return { supabase, uid };
}

/** The other person in a match and my first name, for pushes. */
async function people(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  uid: string,
  matchId: string,
) {
  const [{ data: m }, { data: me }] = await Promise.all([
    supabase.from("matches").select("user_a, user_b").eq("id", matchId).maybeSingle(),
    supabase.from("profiles").select("first_name").eq("id", uid).maybeSingle(),
  ]);
  const other = m ? (m.user_a === uid ? m.user_b : m.user_a) : null;
  return {
    other: other as string | null,
    myName: (me?.first_name as string | undefined) ?? "Your match",
  };
}

/** Spots for this chat: fair trips and shared loves first; `query` searches by name. */
export async function suggestSpotsAction(
  matchId: string,
  query?: string,
  offset = 0,
): Promise<Spot[]> {
  if (!UUID.test(matchId)) return [];
  const { supabase } = await member();
  const [{ data, error }, labels] = await Promise.all([
    supabase.rpc("suggest_spots", {
      p_match: matchId,
      p_limit: 10,
      p_offset: Math.max(0, offset),
      ...(query?.trim() ? { p_query: query.trim().slice(0, 80) } : {}),
    }),
    loveLabels(supabase),
  ]);
  if (error) {
    if (error.code !== "P0002") console.error(`dates: suggestions failed (${error.code})`);
    return [];
  }
  return ((data ?? []) as Parameters<typeof toSpot>[0][]).map((r) => toSpot(r, labels));
}

/** Propose a spot and 1–3 times; the other person gets a push. Returns the new plan. */
export async function proposeDateAction(
  matchId: string,
  spotId: string,
  times: DateTime[],
): Promise<DateResult> {
  if (!UUID.test(matchId) || !UUID.test(spotId)) return { error: D.sendFailed };
  const { supabase, uid } = await member();
  const { error } = await supabase.rpc("propose_date", {
    p_match: matchId,
    p_spot: spotId,
    p_times: times.slice(0, 3).map((t) => ({ starts_at: t.startsAt, ends_at: t.endsAt })),
  });
  if (error) {
    if (error.code === "P0001") return { error: D.setAlready };
    if (error.code === "23514") return { error: D.needTime };
    if (error.code !== "P0002") console.error(`dates: propose failed (${error.code})`);
    return { error: D.sendFailed };
  }
  const plan = await loadDatePlan(supabase, matchId);
  const { other, myName } = await people(supabase, uid, matchId);
  if (other && plan)
    await notify(other, "date", {
      title: app.push.dateProposed.title.replace("{name}", myName),
      body: app.push.dateProposed.body.replace("{spot}", plan.spot.name),
      url: `/chats/${matchId}`,
    });
  return { plan };
}

/** Pick one of the offered times: the date is set, and the proposer gets a push. */
export async function pickTimeAction(
  matchId: string,
  planId: string,
  position: number,
): Promise<DateResult> {
  if (!UUID.test(matchId) || !UUID.test(planId) || ![1, 2, 3].includes(position))
    return { error: D.sendFailed };
  const { supabase, uid } = await member();
  const { error } = await supabase.rpc("pick_date_time", { p_plan: planId, p_position: position });
  if (error) {
    if (error.code !== "P0002") console.error(`dates: pick failed (${error.code})`);
    return { error: D.sendFailed };
  }
  const plan = await loadDatePlan(supabase, matchId);
  const { other, myName } = await people(supabase, uid, matchId);
  const time = plan?.chosen ? plan.times[plan.chosen - 1] : undefined;
  if (other && plan && time)
    await notify(other, "date", {
      title: app.push.dateSet.title,
      body: app.push.dateSet.body
        .replace("{name}", myName)
        .replace("{time}", lagosLabel(time.startsAt))
        .replace("{spot}", plan.spot.name),
      url: `/chats/${matchId}`,
    });
  return { plan };
}

/** Cancel the plan (proposed or set); the other person gets a push. */
export async function cancelDateAction(matchId: string, planId: string): Promise<DateResult> {
  if (!UUID.test(matchId) || !UUID.test(planId)) return { error: D.sendFailed };
  const { supabase, uid } = await member();
  const before = await loadDatePlan(supabase, matchId);
  const { error } = await supabase.rpc("cancel_date", { p_plan: planId });
  if (error) {
    if (error.code !== "P0002") console.error(`dates: cancel failed (${error.code})`);
    return { error: D.sendFailed };
  }
  const { other, myName } = await people(supabase, uid, matchId);
  if (other && before)
    await notify(other, "date", {
      title: app.push.dateCancelled.title,
      body: app.push.dateCancelled.body
        .replace("{name}", myName)
        .replace("{spot}", before.spot.name),
      url: `/chats/${matchId}`,
    });
  return { plan: null };
}

/** "Home safe?": safe or help. */
export async function answerCheckinAction(
  planId: string,
  answer: "safe" | "help",
): Promise<{ ok?: true }> {
  if (!UUID.test(planId) || !["safe", "help"].includes(answer)) return {};
  const { supabase } = await member();
  const { error } = await supabase.rpc("answer_checkin", { p_plan: planId, p_answer: answer });
  if (error) console.error(`dates: check-in not saved (${error.code})`);
  return error ? {} : { ok: true };
}

/** "Closed or wrong?": a member flags a spot for the venue admin. */
export async function flagSpotAction(
  spotId: string,
  note?: string,
): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(spotId)) return { error: D.sendFailed };
  const { supabase } = await member();
  const { error } = await supabase.rpc("flag_spot", {
    p_spot: spotId,
    p_note: note?.trim().slice(0, 300) || null,
  });
  if (error && error.code !== "23505") {
    console.error(`dates: flag failed (${error.code})`);
    return { error: D.sendFailed };
  }
  return { ok: true }; // a repeat flag is fine: it's already in the queue
}

/** The chat's current plan, fetched again when a date card arrives live. */
export async function refreshDateAction(matchId: string): Promise<DateResult> {
  if (!UUID.test(matchId)) return { plan: null };
  const { supabase } = await member();
  return { plan: await loadDatePlan(supabase, matchId) };
}
