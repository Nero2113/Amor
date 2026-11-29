"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import { nextStep, STEPS, type Step } from "./steps";
import { validateAbout, validateCity, validatePrompts } from "./validate";

export type StepState = {
  error?: string;
  errors?: Record<string, string>;
  /** What was submitted, so a form can refill itself after a failed attempt. */
  values?: Record<string, string>;
};
const valuesOf = (form: FormData) =>
  Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
const S = app.onboarding.steps;
/** Versions of the documents people agree to (bump when the legal text changes). */
const TERMS_VERSION = "2026-11-draft";
const PRIVACY_VERSION = "2026-11-draft";

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fonboarding");
  return { supabase, uid };
}
const fail = (what: string, code?: string): StepState => {
  console.error(`onboarding: ${what}`, code);
  return { error: "We couldn't save that just now. Try again in a moment." };
};

/** Record progress, never moving backwards (going back to edit keeps your place). */
async function advance(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  uid: string,
  from: Step,
) {
  const to = nextStep(from);
  const { data } = await supabase.from("profiles").select("onboarding_step").eq("id", uid).single();
  const saved = STEPS.indexOf((data?.onboarding_step ?? "area") as Step);
  if (to !== "done" && STEPS.indexOf(to) > saved)
    await supabase.from("profiles").update({ onboarding_step: to }).eq("id", uid);
  return to;
}

export async function acceptConsent(_prev: StepState, form: FormData): Promise<StepState> {
  if (form.getAll("agree").length !== S.consent.items.length) return { error: S.consent.error };
  const { supabase, uid } = await member();
  const { error } = await supabase.from("consents").upsert({
    user_id: uid,
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    accepted_at: new Date().toISOString(),
  });
  if (error) return fail("consent", error.code);
  redirect("/onboarding/about");
}

export async function saveAbout(_prev: StepState, form: FormData): Promise<StepState> {
  const r = validateAbout({
    firstName: String(form.get("firstName") ?? ""),
    dob: String(form.get("dob") ?? ""),
    gender: String(form.get("gender") ?? ""),
    interestedIn: String(form.get("interestedIn") ?? ""),
  });
  if (!r.ok) return { errors: r.errors, values: valuesOf(form) };
  const { supabase, uid } = await member();
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", uid)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("profiles").update(r.value).eq("id", uid)
    : await supabase
        .from("profiles")
        .insert({ id: uid, ...r.value, city_id: "lagos", onboarding_step: "area" });
  if (error)
    return error.code === "23514"
      ? { errors: { dob: S.about.dobError } }
      : fail("about", error.code);
  redirect("/onboarding/area");
}

export async function saveArea(_prev: StepState, form: FormData): Promise<StepState> {
  const areaId = Number(form.get("areaId"));
  if (!Number.isInteger(areaId) || areaId < 1) return { error: S.area.error };
  const { supabase, uid } = await member();
  const { error } = await supabase
    .from("profiles")
    .update({ city_id: "lagos", area_id: areaId })
    .eq("id", uid);
  if (error) return fail("area", error.code);
  await supabase.from("city_waitlist").delete().eq("user_id", uid);
  await advance(supabase, uid, "area");
  redirect("/onboarding/verify");
}

export async function joinWaitlist(_prev: StepState, form: FormData): Promise<StepState> {
  const r = validateCity(String(form.get("city") ?? ""));
  if (!r.ok) return { errors: r.errors, values: valuesOf(form) };
  const { supabase, uid } = await member();
  const a = await supabase
    .from("profiles")
    .update({ city_id: "elsewhere", area_id: null })
    .eq("id", uid);
  if (a.error) return fail("waitlist profile", a.error.code);
  const b = await supabase.from("city_waitlist").upsert({ user_id: uid, city_name: r.value });
  if (b.error) return fail("waitlist", b.error.code);
  await advance(supabase, uid, "area");
  redirect(`/onboarding/waitlist`);
}

/** For the steps with nothing to save yet (verification, and photos/voice until tasks 6–7). */
export async function continueFrom(step: Step) {
  const { supabase, uid } = await member();
  const to = await advance(supabase, uid, step);
  redirect(to === "done" ? "/onboarding/review" : `/onboarding/${to}`);
}

export async function savePrompts(_prev: StepState, form: FormData): Promise<StepState> {
  const items = [1, 2, 3].map((n) => ({
    promptId: Number(form.get(`prompt${n}`)),
    answer: String(form.get(`answer${n}`) ?? ""),
  }));
  const r = validatePrompts(items);
  if (!r.ok) return { errors: r.errors, values: valuesOf(form) };
  const { supabase, uid } = await member();
  const del = await supabase.from("prompt_answers").delete().eq("user_id", uid);
  if (del.error) return fail("prompts delete", del.error.code);
  const ins = await supabase
    .from("prompt_answers")
    .insert(r.value.map((v) => ({ ...v, user_id: uid })));
  if (ins.error) return fail("prompts", ins.error.code);
  await advance(supabase, uid, "prompts");
  redirect("/onboarding/voice");
}

export async function finishOnboarding(): Promise<StepState> {
  const { supabase, uid } = await member();
  const { error } = await supabase.from("profiles").update({ status: "active" }).eq("id", uid);
  if (error) return fail("finish", error.code);
  // The database marked the login token as onboarded; fetch a fresh token that carries it.
  await supabase.auth.refreshSession();
  redirect("/discover");
}
