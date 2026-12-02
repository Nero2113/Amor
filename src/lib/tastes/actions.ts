"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { advance } from "@/lib/onboarding/progress";
import { createServerClient } from "@/lib/supabase/server";

export type TastesState = { error?: string };
const T = app.onboarding.steps.tastes;

/** Save loves and can't-stands (the database checks the rules), then go on: the next onboarding
 *  step, or back to Profile. */
export async function saveTastes(_prev: TastesState, form: FormData): Promise<TastesState> {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in");
  const loves = form.getAll("love").map(String);
  const hates = form.getAll("hate").map(String);
  const { error } = await supabase.rpc("save_tastes", { loves, hates });
  if (error) {
    if (error.code !== "23514") console.error(`tastes: not saved (${error.code})`);
    return {
      error: error.code === "23514" ? T.error : "We couldn't save that just now. Try again.",
    };
  }
  if (form.get("next") === "profile") redirect("/profile");
  if (!(await advance(supabase, uid, "tastes"))) {
    return { error: "We couldn't save your progress just now. Try again." };
  }
  redirect("/onboarding/values");
}
