import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { DatePlan, Spot } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** Love labels by id ("suya" → "Suya"), for the "You both love…" line. */
export async function loveLabels(supabase: Client): Promise<Map<string, string>> {
  const { data } = await supabase.from("tastes").select("id, label");
  return new Map((data ?? []).map((t: { id: string; label: string }) => [t.id, t.label]));
}

type SpotRow = {
  id: string;
  name: string;
  kind: string;
  address: string | null;
  area_name: string;
  lat: number | string;
  lng: number | string;
  my_minutes: number | null;
  their_minutes: number | null;
  reason: string | null;
};
export const toSpot = (r: SpotRow, labels: Map<string, string>): Spot => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  address: r.address,
  area: r.area_name,
  lat: Number(r.lat),
  lng: Number(r.lng),
  myMinutes: r.my_minutes,
  theirMinutes: r.their_minutes,
  reason: r.reason ? (labels.get(r.reason) ?? r.reason) : null,
});

type PlanRow = {
  id: string;
  status: "proposed" | "set";
  proposer_is_me: boolean;
  spot_id: string;
  spot_name: string;
  spot_kind: string;
  spot_address: string | null;
  spot_lat: number | string;
  spot_lng: number | string;
  area_name: string;
  my_minutes: number | null;
  their_minutes: number | null;
  other_name: string;
  times: { position: number; starts_at: string; ends_at: string }[];
  chosen: number | null;
  spot_changed: boolean;
  can_act: boolean;
};

/** The date plan to show in a chat, or null (row security decides who sees it). */
export async function loadDatePlan(supabase: Client, matchId: string): Promise<DatePlan | null> {
  const { data, error } = await supabase.rpc("my_date_plan", { p_match: matchId });
  if (error) throw new Error(`dates: could not load the plan (${error.code})`);
  const r = ((data ?? []) as PlanRow[])[0];
  if (!r) return null;
  return {
    id: r.id,
    status: r.status,
    proposerIsMe: r.proposer_is_me,
    spot: {
      id: r.spot_id,
      name: r.spot_name,
      kind: r.spot_kind,
      address: r.spot_address,
      area: r.area_name,
      lat: Number(r.spot_lat),
      lng: Number(r.spot_lng),
      myMinutes: r.my_minutes,
      theirMinutes: r.their_minutes,
      reason: null,
    },
    otherName: r.other_name,
    times: [...r.times]
      .sort((a, b) => a.position - b.position)
      .map((t) => ({ startsAt: t.starts_at, endsAt: t.ends_at })),
    chosen: r.chosen,
    spotChanged: r.spot_changed,
    canAct: r.can_act,
  };
}
