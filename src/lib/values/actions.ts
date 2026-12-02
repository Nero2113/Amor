"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { advance } from "@/lib/onboarding/progress";
import { createServerClient } from "@/lib/supabase/server";

export type ValuesState = { error?: string };
const V = app.onboarding.steps.values;

/** Save all five answers (the database checks them), then the next step or back to Profile. */
export async function saveValues(_prev: ValuesState, form: FormData): Promise<ValuesState> {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in");
  const answers = [1, 2, 3, 4, 5].map((id) => ({
    question_id: id,
    answer: String(form.get(`q${id}`) ?? ""),
    dealbreaker: form.get(`deal${id}`) === "on",
  }));
  if (answers.some((a) => !a.answer)) return { error: V.error };
  const { error } = await supabase.rpc("save_values", { answers });
  if (error) {
    if (error.code === "P0001") return { error: V.tooOften };
    if (error.code !== "23514") console.error(`values: not saved (${error.code})`);
    return {
      error: error.code === "23514" ? V.error : "We couldn't save that just now. Try again.",
    };
  }
  if (form.get("next") === "profile") redirect("/profile");
  if (!(await advance(supabase, uid, "values")))
    return { error: "We couldn't save your progress just now. Try again." };
  redirect("/onboarding/voice");
}
