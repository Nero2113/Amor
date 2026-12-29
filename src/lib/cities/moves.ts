"use server";

import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { moveRequestError } from "./move-errors";
import { CITY_NAMES, isCityId, type AdminMove, type MoveReason, type MyMove } from "./types";

const M = app.settings.move;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REASONS: MoveReason[] = ["not_confirmed", "too_soon", "other"];

function toMove(r: Record<string, unknown>): MyMove {
  return {
    id: String(r.id),
    toCity: String(r.to_city),
    toCityName: String(r.to_city_name),
    toAreaName: String(r.to_area_name),
    status: r.status as MyMove["status"],
    reason: REASONS.includes(r.reason as MoveReason) ? (r.reason as MoveReason) : null,
  };
}

/** The member's latest request to move city, if any. */
export async function loadMyMove(): Promise<MyMove | null> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("my_city_move");
  if (error) throw new Error(`moves: mine (${error.code})`);
  const r = ((data ?? []) as Record<string, unknown>[])[0];
  return r ? toMove(r) : null;
}

/** Ask support to move to an area in another Amor city. */
export async function requestMoveAction(
  city: string,
  area: number,
  note: string,
): Promise<{ error?: string; move?: MyMove }> {
  if (!isCityId(city) || !Number.isInteger(area) || area < 1) return { error: M.needArea };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("request_city_move", {
    p_city: city,
    p_area: area,
    p_note: note.slice(0, 200),
  });
  if (error) {
    if (error.code !== "23505") console.error(`moves: request failed (${error.code})`);
    return { error: moveRequestError(error.code) };
  }
  return { move: (await loadMyMove()) ?? undefined };
}

export async function cancelMoveAction(id: string): Promise<{ ok: boolean }> {
  if (!UUID.test(id)) return { ok: false };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("cancel_city_move", { p_id: id });
  return { ok: !error && data === true };
}

/** Staff only: open requests (the database refuses everyone else; the page answers not-found). */
export async function adminMovesAction(): Promise<AdminMove[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_city_moves");
  if (error) notFound();
  const name = (c: unknown) => (isCityId(c) ? CITY_NAMES[c] : String(c));
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    firstName: String(r.first_name),
    fromCity: name(r.from_city),
    fromArea: (r.from_area_name as string | null) ?? null,
    toCity: name(r.to_city),
    toArea: String(r.to_area_name),
    note: (r.note as string | null) ?? null,
    createdAt: String(r.created_at),
    accountAgeDays: Number(r.account_age_days),
    pastMoves: Number(r.past_moves),
    hasPlus: r.has_plus === true,
    upcomingTickets: Number(r.upcoming_tickets),
  }));
}

/** Staff: approve or decline; the member gets a push with the answer. */
export async function decideMoveAction(
  id: string,
  approve: boolean,
  reason: MoveReason | null,
): Promise<{ ok: boolean; gone?: boolean }> {
  if (!UUID.test(id) || (!approve && !REASONS.includes(reason as MoveReason))) return { ok: false };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_decide_move", {
    p_id: id,
    p_approve: approve,
    p_reason: approve ? null : reason,
  });
  if (error) return { ok: false };
  if (data !== true) return { ok: false, gone: true };
  const admin = createAdminClient();
  const { data: row } = admin
    ? await admin.from("city_moves").select("user_id, to_city").eq("id", id).maybeSingle()
    : { data: null };
  if (row) {
    const city = isCityId(row.to_city) ? CITY_NAMES[row.to_city] : String(row.to_city);
    const P = app.push.cityMove;
    await notify(
      String(row.user_id),
      "city_move",
      approve
        ? { title: P.approvedTitle.replace("{city}", city), body: P.approvedBody, url: "/discover" }
        : { title: P.declinedTitle, body: P.declinedBody, url: "/settings" },
    );
  }
  return { ok: true };
}
