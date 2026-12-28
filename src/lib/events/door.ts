"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import { missingFunction } from "./buy";

/** An organiser's door: the organiser, co-hosts and door team. The database checks who may scan. */
const D = app.studio.door;

export type DoorScanResult = { ok: boolean; message: string; retry?: boolean };

async function signedIn(eventId: string) {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    redirect(`/sign-in?next=${encodeURIComponent(`/studio/events/${eventId}/door`)}`);
  }
  return supabase;
}

/** "off": the database isn't updated yet. Null: no such event, or not yours to scan. */
export async function doorEventAction(eventId: string): Promise<{ name: string } | "off" | null> {
  const supabase = await signedIn(eventId);
  const { data, error } = await supabase.rpc("event_door", { p_event: eventId });
  if (error) {
    if (missingFunction(error.code)) return "off";
    if (error.code === "22P02") return null; // not an event id at all
    throw new Error(`event_door: ${error.code}`);
  }
  const [event] = data as { name: string }[];
  return event ? { name: event.name } : null;
}

export async function scanEventTicketAction(
  eventId: string,
  token: string,
): Promise<DoorScanResult> {
  const supabase = await signedIn(eventId);
  const { data, error } = await supabase.rpc("scan_event_ticket", {
    p_event: eventId,
    p_token: token,
  });
  if (error) {
    if (error.code === "42501") return { ok: false, message: D.refused };
    if (missingFunction(error.code)) return { ok: false, message: D.off };
    // Only a passing failure lets the camera read the same code again.
    return { ok: false, message: D.failed, retry: true };
  }
  const [r] = data as { result: string; first_name: string | null; ticket_name: string | null }[];
  const named = (text: string) =>
    text.replace("{name}", r?.first_name ?? "").replace("{ticket}", r?.ticket_name ?? "");
  switch (r?.result) {
    case "ok":
      return { ok: true, message: named(D.ok) };
    case "already":
      return { ok: false, message: named(D.already) };
    case "wrong_event":
      return { ok: false, message: D.wrongEvent };
    case "refused":
      return { ok: false, message: D.holderRefused };
    case "not_open":
      return { ok: false, message: D.notOpen };
    case "paused":
      return { ok: false, message: D.paused };
    case "unknown":
      return { ok: false, message: D.unknown };
    default:
      return { ok: false, message: D.failed };
  }
}
