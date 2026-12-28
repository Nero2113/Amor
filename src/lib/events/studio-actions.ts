"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import {
  ticketError,
  ticketStatus,
  type PromoPayload,
  type TicketSetup,
  type TicketStatus,
  type TypePayload,
} from "./tickets";

/** Studio's ticket types and promo codes. The database checks who you are and every rule. */
export type TicketActions = {
  status: () => Promise<TicketStatus>;
  setup: (eventId: string) => Promise<TicketSetup | null>;
  saveTypes: (eventId: string, types: TypePayload[]) => Promise<{ error?: string }>;
  savePromos: (eventId: string, promos: PromoPayload[]) => Promise<{ error?: string }>;
};

const E = app.studio.tickets.errors;
const NOBODY = "00000000-0000-0000-0000-000000000000";

async function signedIn() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/sign-in?next=%2Fstudio");
  return supabase;
}

/** "off" until the database has organiser tickets (then Studio doesn't offer them). */
export async function ticketStatusAction(): Promise<TicketStatus> {
  const supabase = await signedIn();
  const [account, probe] = await Promise.all([
    supabase.rpc("my_payout_account"),
    // No event has this id: a database with organiser tickets answers "not your event".
    supabase.rpc("organiser_ticket_setup", { p_event: NOBODY }),
  ]);
  // Paid tickets need an account Amor can pay out to after the event (a transfer recipient).
  if (!account.error) {
    const rows = (account.data ?? []) as { confirmed: boolean }[];
    return ticketStatus({ error: null, saved: rows[0]?.confirmed === true }, probe.error);
  }
  // Before the database knows transfer recipients: as before.
  const payouts =
    account.error.code === "PGRST202" || account.error.code === "42883"
      ? await supabase.rpc("my_payouts")
      : account;
  return ticketStatus(
    { error: payouts.error, saved: !!(payouts.data as unknown[] | null)?.length },
    probe.error,
  );
}

export async function ticketSetupAction(eventId: string): Promise<TicketSetup | null> {
  const supabase = await signedIn();
  const { data, error } = await supabase.rpc("organiser_ticket_setup", { p_event: eventId });
  return error ? null : (data as TicketSetup);
}

export async function saveTicketTypesAction(
  eventId: string,
  types: TypePayload[],
): Promise<{ error?: string }> {
  const supabase = await signedIn();
  const { error } = await supabase.rpc("save_ticket_types", { p_event: eventId, p: types });
  if (!error) return {};
  const key = ticketError(error.code, error.message);
  return { error: key === "check" ? E.checkTypes : E[key] };
}

export async function savePromosAction(
  eventId: string,
  promos: PromoPayload[],
): Promise<{ error?: string }> {
  const supabase = await signedIn();
  const { error } = await supabase.rpc("save_promos", { p_event: eventId, p: promos });
  if (!error) return {};
  const key = ticketError(error.code, error.message);
  return { error: key === "check" ? E.checkPromos : E[key] };
}

/** How an event did: counts only. checkins is null until it ends, matches until 5 people have checked in. */
export type EventStats = {
  views: number;
  types: { name: string; sold: number }[];
  earnings_kobo: number;
  checkins: number | null;
  matches: number | null;
};

/** Null: couldn't load (e.g. the database isn't updated yet). */
export async function eventStatsAction(eventId: string): Promise<EventStats | null> {
  const supabase = await signedIn();
  const { data, error } = await supabase.rpc("event_stats", { p_event: eventId });
  return error ? null : (data as EventStats);
}
