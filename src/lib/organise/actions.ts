"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { appUrl } from "@/lib/site/urls";
import { createAdminClient } from "@/lib/supabase/admin";
import { purgeExpiredMedia } from "@/lib/studio/storage";
import { createServerClient } from "@/lib/supabase/server";
import { applicationProblem, cleanApplication } from "./application";
import type { Application, EventFields, OrgEvent, OrganiserStatus } from "./types";

const O = app.organise;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function signedIn() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in?next=%2Fstudio");
  return supabase;
}

export async function organiserStatusAction(): Promise<OrganiserStatus> {
  const supabase = await signedIn();
  const { data } = await supabase.rpc("my_organiser");
  const r = (
    (data ?? []) as {
      status: NonNullable<OrganiserStatus>["status"];
      reason: string | null;
      decided_at: string | null;
      notice_unseen: boolean;
    }[]
  )[0];
  return r
    ? { status: r.status, reason: r.reason, decidedAt: r.decided_at, unseen: r.notice_unseen }
    : null;
}

/** "Got it" on the decision card. */
export async function seenNoticeAction(): Promise<void> {
  const supabase = await signedIn();
  await supabase.rpc("seen_organiser_notice");
}

export async function applyAction(a: Application): Promise<{ ok?: true; error?: string }> {
  const supabase = await signedIn();
  const clean = cleanApplication(a);
  const problem = applicationProblem(clean);
  if (problem) return { error: problem };
  const { error } = await supabase.rpc("apply_organiser", { p: clean });
  if (error) return { error: O.failed };
  return { ok: true };
}

type Row = {
  id: string;
  name: string;
  venue: string;
  area_id: number;
  area_name: string;
  starts_at: string;
  ends_at: string;
  link: string;
  description: string | null;
  code: string;
  status: "live" | "cancelled";
  checkins: number | null;
  category?: string;
  price_naira?: number | null;
  dress_code?: string | null;
  age_min?: number | null;
  age_max?: number | null;
  capacity?: number | null;
};

export async function organiserEventsAction(): Promise<OrgEvent[]> {
  const supabase = await signedIn();
  const { data, error } = await supabase.rpc("organiser_events");
  if (error) return [];
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    name: r.name,
    venue: r.venue,
    areaId: r.area_id,
    area: r.area_name,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    link: r.link,
    description: r.description,
    code: r.code,
    status: r.status,
    checkins: r.checkins,
    // Before the event-details update reaches the database these are missing: plain events.
    category: r.category ?? "other",
    priceNaira: r.price_naira ?? null,
    dressCode: r.dress_code ?? null,
    ageMin: r.age_min ?? null,
    ageMax: r.age_max ?? null,
    capacity: r.capacity ?? null,
  }));
}

export async function saveEventAction(
  id: string | null,
  f: EventFields,
): Promise<{ id?: string; error?: string }> {
  if (id !== null && !UUID.test(id)) return { error: O.failed };
  const supabase = await signedIn();
  const { data, error } = await supabase.rpc("organiser_save_event", {
    p_event: id,
    p: {
      name: f.name,
      venue: f.venue,
      area_id: f.areaId,
      starts_at: f.startsAt,
      ends_at: f.endsAt,
      // Selling on Amor needs no link of its own: point at What's on (the database wants https).
      link: f.sellOnAmor && !f.link ? appUrl("/events").replace(/^http:/, "https:") : f.link,
      description: f.description,
      category: f.category,
      price_naira: f.priceNaira,
      dress_code: f.dressCode,
      age_min: f.ageMin,
      age_max: f.ageMax,
      capacity: f.capacity,
    },
  });
  if (error) return { error: error.code === "23514" ? O.form.invalid : O.failed };
  return { id: data as string };
}

export async function cancelEventAction(id: string): Promise<{ ok?: true; error?: string }> {
  if (!UUID.test(id)) return { error: O.failed };
  const supabase = await signedIn();
  const { error } = await supabase.rpc("organiser_cancel_event", { p_event: id });
  if (error) return { error: O.failed };
  // A cancelled event's poster and trailer go at once.
  const admin = createAdminClient();
  if (admin) await purgeExpiredMedia(admin);
  return { ok: true };
}

export async function newCodeAction(id: string): Promise<{ code?: string; error?: string }> {
  if (!UUID.test(id)) return { error: O.failed };
  const supabase = await signedIn();
  const { data, error } = await supabase.rpc("organiser_new_code", { p_event: id });
  return error ? { error: O.failed } : { code: data as string };
}
