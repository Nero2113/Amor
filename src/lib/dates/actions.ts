"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { createServerClient } from "@/lib/supabase/server";
import { loadDatePlan, loveLabels, toSpot } from "./data";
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

// Task 7 builds picking and cancelling.
export async function pickTimeAction(
  matchId: string,
  planId: string,
  position: number,
): Promise<DateResult> {
  void matchId;
  void planId;
  void position;
  throw new Error("dates: picking a time arrives in the next step");
}
export async function cancelDateAction(matchId: string, planId: string): Promise<DateResult> {
  void matchId;
  void planId;
  throw new Error("dates: cancelling arrives in the next step");
}
