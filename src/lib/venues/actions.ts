"use server";

import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { createServerClient } from "@/lib/supabase/server";
import type { AdminSpot, SpotFields, SpotFlag, VenueFilter } from "./types";

const V = app.venues;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Venue admins only (the database checks again on every call). */
async function admin() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) notFound();
  const { data: ok } = await supabase.rpc("can_manage_spots", { uid });
  if (ok !== true) notFound();
  return supabase;
}

type Row = {
  id: string;
  name: string;
  kind: string;
  address: string | null;
  area_name: string;
  area_id: number;
  lat: number | string;
  lng: number | string;
  active: boolean;
  source: "overture" | "admin";
  open_flags: number;
};
const toSpot = (r: Row): AdminSpot => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  address: r.address,
  area: r.area_name,
  areaId: r.area_id,
  lat: Number(r.lat),
  lng: Number(r.lng),
  active: r.active,
  source: r.source,
  openFlags: r.open_flags,
});

export async function listSpotsAction(f: VenueFilter, offset = 0): Promise<AdminSpot[]> {
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_spots", {
    p_query: f.query?.trim() || null,
    p_kind: f.kind || null,
    p_active: f.active ?? null,
    p_offset: Math.max(0, offset),
  });
  if (error) throw new Error(`venues: could not list (${error.code})`);
  return ((data ?? []) as Row[]).map(toSpot);
}

export async function saveSpotAction(
  id: string | null,
  s: SpotFields,
): Promise<{ id?: string; error?: string }> {
  if (id !== null && !UUID.test(id)) return { error: V.failed };
  if (!s.name.trim() || !s.kind || !s.areaId || !Number.isFinite(s.lat) || !Number.isFinite(s.lng))
    return { error: V.form.required };
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_save_spot", {
    p_spot: id,
    p: {
      name: s.name,
      kind: s.kind,
      address: s.address,
      area_id: s.areaId,
      lat: s.lat,
      lng: s.lng,
    },
  });
  if (error) {
    if (error.code !== "23514") console.error(`venues: save failed (${error.code})`);
    return { error: error.code === "23514" ? V.form.required : V.failed };
  }
  return { id: data as string };
}

/** Hide or show a spot. Hiding tells the people with plans there (once each). */
export async function setSpotActiveAction(
  id: string,
  active: boolean,
  reason: string,
): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(id)) return { error: V.failed };
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_set_spot_active", {
    p_spot: id,
    p_active: active,
    p_reason: reason.slice(0, 300),
  });
  if (error) {
    console.error(`venues: hide/show failed (${error.code})`);
    return { error: V.failed };
  }
  const { data: spot } = await supabase.rpc("admin_spots", {
    p_query: null,
    p_kind: null,
    p_active: null,
    p_offset: 0,
  });
  const name = ((spot ?? []) as Row[]).find((r) => r.id === id)?.name ?? "";
  for (const r of (data ?? []) as {
    plan_id: string;
    user_id: string;
    change: "lapsed" | "changed";
  }[]) {
    const copy = r.change === "lapsed" ? app.push.dateSpotLapsed : app.push.dateSpotChanged;
    try {
      await notify(r.user_id, "date", {
        title: copy.title,
        body: copy.body.replace("{spot}", name),
        url: "/chats",
      });
    } catch (e) {
      console.error(`venues: one push not sent (${(e as Error).message})`);
    }
  }
  return { ok: true };
}

export async function spotFlagsAction(): Promise<SpotFlag[]> {
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_spot_flags");
  if (error) throw new Error(`venues: could not list flags (${error.code})`);
  return (
    (data ?? []) as {
      id: string;
      spot_id: string;
      spot_name: string;
      note: string | null;
      created_at: string;
    }[]
  ).map((f) => ({
    id: f.id,
    spotId: f.spot_id,
    spotName: f.spot_name,
    note: f.note,
    createdAt: f.created_at,
  }));
}

export async function resolveFlagAction(id: string): Promise<{ ok?: true }> {
  if (!UUID.test(id)) return {};
  const supabase = await admin();
  const { error } = await supabase.rpc("admin_resolve_flag", { p_flag: id });
  return error ? {} : { ok: true };
}
