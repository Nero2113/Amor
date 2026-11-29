import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import { nextStep, STEPS, type Step } from "./steps";

/**
 * Record onboarding progress, never moving backwards (going back to edit keeps your place).
 * Server-only on purpose: each step's own action checks that step before calling this.
 * Returns where to go next, or null if progress couldn't be saved.
 */
export async function advance(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  uid: string,
  from: Step,
): Promise<Step | "done" | null> {
  const to = nextStep(from);
  const { data, error } = await supabase.rpc("my_profile").select("onboarding_step").maybeSingle();
  if (error) {
    console.error("onboarding: could not read progress", error.code);
    return null;
  }
  const saved = STEPS.indexOf((data?.onboarding_step ?? "area") as Step);
  if (to !== "done" && STEPS.indexOf(to) > saved) {
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ onboarding_step: to })
      .eq("id", uid);
    if (saveError) {
      console.error("onboarding: could not save progress", saveError.code);
      return null;
    }
  }
  return to;
}
