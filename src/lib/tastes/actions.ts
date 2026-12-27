"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { advance } from "@/lib/onboarding/progress";
import { createServerClient } from "@/lib/supabase/server";
import { cleanLabel, labelProblem, type LabelProblem } from "./custom";
import type { Taste } from "./data";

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

export type AddOwnResult =
  { taste: Taste } | { problem: LabelProblem | "emoji" | "full" | "failed" };

/** Add your own love or can't-stand (the database checks the rules and the word filter; the same
 *  label typed by anyone is one shared item). It isn't saved on your profile until you press Save. */
export async function addOwnTaste(label: string, emoji: string): Promise<AddOwnResult> {
  const clean = cleanLabel(String(label ?? ""));
  const problem = labelProblem(clean);
  if (problem) return { problem };
  const supabase = await createServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/sign-in");
  const { data: id, error } = await supabase.rpc("add_custom_taste", {
    label: clean,
    emoji: String(emoji ?? "").slice(0, 16),
  });
  if (error || typeof id !== "string") {
    const m = error?.message ?? "";
    if (error?.code === "23514") {
      if (/emoji/.test(m)) return { problem: "emoji" };
      if (/5 of your own/.test(m)) return { problem: "full" };
      const why = m.match(/\((short|long|contact|chars|blocked)\)/)?.[1] as
        LabelProblem | undefined;
      return { problem: why ?? "blocked" }; // "hidden" (staff took it down) reads as blocked
    }
    console.error(`tastes: own item not added (${error?.code})`);
    return { problem: "failed" };
  }
  const { data: row, error: readError } = await supabase
    .from("tastes")
    .select("id, label, emoji, side, official")
    .eq("id", id)
    .single();
  if (readError || !row) return { problem: "failed" };
  return { taste: row as Taste };
}
