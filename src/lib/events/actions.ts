"use server";

import { redirect } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { normaliseCode } from "./code";
import type { CheckInResult } from "./types";

/** Check in with an event's code. No location is ever sent or collected. */
export async function checkInAction(code: string): Promise<CheckInResult> {
  const supabase = await createServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/sign-in?next=%2Fcheck-in");
  const { data, error } = await supabase.rpc("check_in", { p_code: normaliseCode(code) });
  if (error) return { result: "wrong" };
  const r = ((data ?? []) as { result: CheckInResult["result"]; name: string | null }[])[0];
  return r ? { result: r.result, ...(r.name ? { name: r.name } : {}) } : { result: "wrong" };
}

/** Follow or unfollow an organiser. False if it didn't save. */
export async function followOrganiserAction(slug: string, follow: boolean): Promise<boolean> {
  const supabase = await createServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/sign-in");
  const { error } = await supabase.rpc(follow ? "follow_organiser" : "unfollow_organiser", {
    p_slug: slug,
  });
  return !error;
}
