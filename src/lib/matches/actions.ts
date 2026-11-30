"use server";

import { createServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The member has seen the "It's a match" moment for this match (shown once). */
export async function markMatchSeenAction(matchId: string): Promise<void> {
  if (!UUID.test(matchId)) return;
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("mark_match_seen", { p_match: matchId });
  if (error) console.error(`matches: could not mark seen (${error.code})`);
}
