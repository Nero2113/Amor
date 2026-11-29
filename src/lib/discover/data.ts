import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import { DEFAULT_PREFS, type DiscoveryPrefs } from "./prefs";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** The member's deck preferences (defaults until they change them). */
export async function loadPrefs(supabase: Client, uid: string): Promise<DiscoveryPrefs> {
  const { data, error } = await supabase
    .from("discovery_prefs")
    .select("age_min, age_max")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw new Error(`discover: could not read preferences (${error.code})`);
  return data ? { ageMin: data.age_min, ageMax: data.age_max } : DEFAULT_PREFS;
}
