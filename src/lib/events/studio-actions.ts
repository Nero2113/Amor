"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { myPayoutsAction } from "@/lib/organisers/payouts";
import { createServerClient } from "@/lib/supabase/server";
import {
  ticketError,
  type PromoPayload,
  type SavedPromo,
  type SavedType,
  type TypePayload,
} from "./tickets";

/** Studio's ticket types and promo codes. The database checks who you are and every rule. */
export type TicketStatus = "ready" | "no-payouts" | "off";
export type TicketSetup = { types: SavedType[]; promos: SavedPromo[] };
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
  const payouts = await myPayoutsAction();
  // No event has this id: a database with organiser tickets answers "not your event".
  const { error } = await supabase.rpc("organiser_ticket_setup", { p_event: NOBODY });
  if (payouts === undefined || error?.code !== "42501") return "off";
  return payouts ? "ready" : "no-payouts";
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
