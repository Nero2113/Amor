import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { canOpen, currentStep, type Position, type Step } from "./steps";

export type OnboardingProfile = {
  id: string;
  first_name: string;
  dob: string;
  gender: "woman" | "man";
  interested_in: string[];
  city_id: string;
  area_id: number | null;
  onboarding_step: string;
  status: string;
};

/** The signed-in member's onboarding state, read as them (row-level security applies). */
export async function loadOnboarding() {
  await connection(); // per-request data: never part of a prerendered shell
  const supabase = await createServerClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fonboarding");
  const [consent, profile] = await Promise.all([
    supabase.from("consents").select("user_id").eq("user_id", uid).maybeSingle(),
    // Own private fields (birthday, onboarding step) come only through my_profile().
    supabase
      .rpc("my_profile")
      .select(
        "id, first_name, dob, gender, interested_in, city_id, area_id, onboarding_step, status",
      )
      .maybeSingle(),
  ]);
  if (consent.error) throw new Error(`onboarding: could not read consent (${consent.error.code})`);
  if (profile.error) throw new Error(`onboarding: could not read profile (${profile.error.code})`);
  const p = profile.data as OnboardingProfile | null;
  const position: Position = currentStep({ consented: Boolean(consent.data), profile: p });
  return { supabase, uid, profile: p, position };
}

/**
 * Where finished members go. Via the refresh route, not straight to /discover: if their login
 * token is older than their finished profile (finished on another device, or the refresh
 * failed), the proxy would send them back here, round and round.
 */
export const FINISHED = "/auth/refresh?next=%2Fdiscover";

/** Sends people to the right step if they open one they can't use yet. */
export function guard(position: Position, step: Step) {
  if (position === "done") redirect(FINISHED);
  if (!canOpen(step, position)) redirect(`/onboarding/${position}`);
}
