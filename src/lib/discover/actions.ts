"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { parseAgeRange } from "./prefs";

export type PrefsState = { error?: string; saved?: boolean };

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fdiscover");
  return { supabase, uid };
}

/** Save the deck's age range (the filters card). */
export async function saveDiscoveryPrefs(_prev: PrefsState, form: FormData): Promise<PrefsState> {
  const r = parseAgeRange(String(form.get("ageMin") ?? ""), String(form.get("ageMax") ?? ""));
  if (!r.ok) return { error: r.error };
  const { supabase, uid } = await member();
  const { error } = await supabase
    .from("discovery_prefs")
    .upsert({ user_id: uid, age_min: r.value.ageMin, age_max: r.value.ageMax });
  if (error) {
    console.error(`discover: preferences not saved (${error.code})`);
    return { error: "We couldn't save that just now. Try again in a moment." };
  }
  revalidatePath("/app/discover");
  return { saved: true };
}
