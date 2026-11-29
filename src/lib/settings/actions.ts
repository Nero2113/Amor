"use server";
/* eslint-disable @typescript-eslint/no-unused-vars -- useActionState passes the previous state */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { NOTIFICATION_KEYS } from "./data";

export type SettingsState = { error?: string; saved?: boolean };
const TRY_AGAIN = "We couldn't save that just now. Try again in a moment.";

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fsettings");
  return { supabase, uid };
}
/** Status changes are checked by the database (own row only, allowed moves only). */
async function setStatus(status: string): Promise<SettingsState> {
  const { supabase, uid } = await member();
  const { error } = await supabase.from("profiles").update({ status }).eq("id", uid);
  if (error) {
    console.error(`settings: status change refused (${error.code})`);
    return { error: TRY_AGAIN };
  }
  revalidatePath("/app/settings");
  return {};
}

// (Each takes the form's previous state so it can be used with useActionState.)
export const pauseAccount = async (_prev: SettingsState): Promise<SettingsState> =>
  setStatus("paused");
export const resumeAccount = async (_prev: SettingsState): Promise<SettingsState> =>
  setStatus("active");
export const requestDeletion = async (_prev: SettingsState): Promise<SettingsState> =>
  setStatus("pending_deletion");

/** Undo: back to how the account was (visible or paused). */
export async function keepAccount(_prev: SettingsState): Promise<SettingsState> {
  const { supabase, uid } = await member();
  const { data } = await supabase
    .from("profiles")
    .select("status_before_deletion")
    .eq("id", uid)
    .maybeSingle();
  return setStatus(data?.status_before_deletion ?? "active");
}

export async function saveNotifications(
  _prev: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  const { supabase, uid } = await member();
  const prefs = Object.fromEntries(NOTIFICATION_KEYS.map((k) => [k, form.get(k) === "on"]));
  const { error } = await supabase.from("notification_prefs").upsert({ user_id: uid, ...prefs });
  if (error) {
    console.error(`settings: notifications not saved (${error.code})`);
    return { error: TRY_AGAIN };
  }
  return { saved: true };
}
