"use server";

import { createServerClient } from "@/lib/supabase/server";

/** How many people in my city swiped in the last 10 minutes (rounded down to 10), or null when it's
 *  under 20, not date night, or not signed in. */
export async function swipingNowAction(): Promise<number | null> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("swiping_now");
  if (error) return null;
  return typeof data === "number" ? data : null;
}
