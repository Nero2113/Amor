"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cleanSource, SOURCE_COOKIE } from "@/lib/marketing/source";
import app from "@/content/app.json";
import { matchCity } from "@/lib/cities/match";
import { isCityId, type CityId } from "@/lib/cities/types";
import { createServerClient } from "@/lib/supabase/server";
import { advance } from "./progress";
import { isSkippable, STEPS, stepToFix, type Step } from "./steps";
import { validateAbout, validateCity, validatePrompts } from "./validate";
import { PRIVACY_VERSION, TERMS_VERSION } from "./versions";

export type StepState = {
  error?: string;
  errors?: Record<string, string>;
  /** What was submitted, so a form can refill itself after a failed attempt. */
  values?: Record<string, string>;
  /** "Somewhere else" typed an Amor city: the form shows that city's map instead (nothing saved). */
  matchedCity?: CityId;
};
const valuesOf = (form: FormData) =>
  Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
const S = app.onboarding.steps;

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

/** Credit the sign-up to the tagged link that brought them, if any (never blocks sign-up). */
async function recordSource(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const source = cleanSource((await cookies()).get(SOURCE_COOKIE)?.value);
  if (!source) return;
  const { error } = await supabase.rpc("record_signup_source", { src: source });
  if (error) console.error("onboarding: sign-up source", error.code);
}

export async function acceptConsent(_prev: StepState, form: FormData): Promise<StepState> {
  if (form.getAll("agree").length !== S.consent.items.length) return { error: S.consent.error };
  const { supabase, uid } = await member();
  const { error } = await supabase.from("consents").upsert({
    user_id: uid,
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    accepted_at: new Date().toISOString(),
    // The 4th tick: explicit consent for faith and who they're interested in (NDPA s.30).
    sensitive_at: new Date().toISOString(),
  });
  if (error) return fail("consent", error.code);
  await recordSource(supabase);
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
  const cityId = form.get("cityId") ?? "lagos";
  if (!isCityId(cityId) || !Number.isInteger(areaId) || areaId < 1) return { error: S.area.error };
  const { supabase, uid } = await member();
  // The database refuses an area outside the chosen city.
  const { error } = await supabase
    .from("profiles")
    .update({ city_id: cityId, area_id: areaId })
    .eq("id", uid);
  if (error) return fail("area", error.code);
  await supabase.from("city_waitlist").delete().eq("user_id", uid);
  if (!(await advance(supabase, uid, "area"))) return fail("area progress");
  redirect("/onboarding/verify");
}

export async function joinWaitlist(_prev: StepState, form: FormData): Promise<StepState> {
  const r = validateCity(String(form.get("city") ?? ""));
  if (!r.ok) return { errors: r.errors, values: valuesOf(form) };
  const matchedCity = matchCity(r.value);
  if (matchedCity) return { matchedCity, values: valuesOf(form) };
  const { supabase, uid } = await member();
  const a = await supabase
    .from("profiles")
    .update({ city_id: "elsewhere", area_id: null })
    .eq("id", uid);
  if (a.error) return fail("waitlist profile", a.error.code);
  const b = await supabase.from("city_waitlist").upsert({ user_id: uid, city_name: r.value });
  if (b.error) return fail("waitlist", b.error.code);
  if (!(await advance(supabase, uid, "area"))) return fail("waitlist progress");
  redirect(`/onboarding/waitlist`);
}

/** Steps with nothing to save: verification (switched off for now) and the optional voice intro. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the last result
export async function continueFromVerify(_prev: StepState): Promise<StepState> {
  const { supabase, uid } = await member();
  if (!(await advance(supabase, uid, "verify"))) return fail("verify progress");
  redirect("/onboarding/photos");
}

/** "Skip for now" on a step that isn't part of the bare minimum (see isSkippable). Nothing is
 *  saved for the step; the member can fill it in later from Edit profile. */
export async function skipStep(form: FormData): Promise<void> {
  const step = String(form.get("step") ?? "") as Step;
  if (!(STEPS as readonly string[]).includes(step) || !isSkippable(step)) return;
  const { supabase, uid } = await member();
  const to = await advance(supabase, uid, step);
  if (to) redirect(to === "done" ? "/onboarding/review" : `/onboarding/${to}`);
}

/** "Done" on Edit profile › Voice intro (recording and removing save as they happen). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the last result
export async function doneWithVoice(_prev: StepState): Promise<StepState> {
  redirect("/profile/edit");
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the last result
export async function continueFromVoice(_prev: StepState): Promise<StepState> {
  const { supabase, uid } = await member();
  if (!(await advance(supabase, uid, "voice"))) return fail("voice progress");
  redirect("/onboarding/review");
}

export async function savePrompts(_prev: StepState, form: FormData): Promise<StepState> {
  // A note's prompt is a list id, or "own" with the member's question in own{n}.
  const items = [1, 2, 3].map((n) => {
    const answer = String(form.get(`answer${n}`) ?? "");
    return form.get(`prompt${n}`) === "own"
      ? { ownQuestion: String(form.get(`own${n}`) ?? ""), answer }
      : { promptId: Number(form.get(`prompt${n}`)), answer };
  });
  const r = validatePrompts(items);
  if (!r.ok) return { errors: r.errors, values: valuesOf(form) };
  const { supabase, uid } = await member();
  // All three answers are replaced in one database step, or nothing changes.
  const { error } = await supabase.rpc("save_prompt_answers", {
    answers: r.value.map(({ position: _, ...row }) => row),
  });
  if (error) return { ...fail("prompts", error.code), values: valuesOf(form) };
  if (form.get("next") === "profile") redirect("/profile?saved=1"); // Edit profile: no step to move on
  if (!(await advance(supabase, uid, "prompts")))
    return { ...fail("prompts progress"), values: valuesOf(form) };
  redirect("/onboarding/tastes");
}

export async function finishOnboarding(): Promise<StepState> {
  const { supabase, uid } = await member();
  const { error } = await supabase.from("profiles").update({ status: "active" }).eq("id", uid);
  if (error) {
    // Something is still missing (e.g. loves, for people who were part-way through when that
    // step was added): go to the step that fixes it rather than a dead-end "try again".
    const fix = error.code === "23514" ? stepToFix(error.message) : null;
    if (fix) redirect(`/onboarding/${fix}`);
    return fail("finish", error.code);
  }
  // The database marked the login token as onboarded; fetch a fresh token that carries it.
  // If that fails, the refresh route tries again (or asks them to sign in once more).
  const refreshed = await supabase.auth.refreshSession();
  redirect(refreshed.error ? "/auth/refresh?next=%2Fdiscover" : "/discover");
}

/** Members who joined before 2026-12-22: explicit consent for sensitive data, asked once. */
export async function giveSensitiveConsent(): Promise<{ error?: string }> {
  const { supabase } = await member();
  let { error } = await supabase.rpc("give_sensitive_consent", {
    p_privacy_version: PRIVACY_VERSION,
    p_terms_version: TERMS_VERSION,
  });
  // Before the database records the Terms version here too: as before.
  if (error?.code === "PGRST202" || error?.code === "42883")
    ({ error } = await supabase.rpc("give_sensitive_consent", {
      p_privacy_version: PRIVACY_VERSION,
    }));
  if (error) {
    console.error("consent: sensitive", error.code);
    return { error: app.consentUpdate.failed };
  }
  return {};
}

/** The "We've updated our Privacy policy and Terms" notice: seen, so it doesn't show again. */
export async function seenPolicyUpdate(): Promise<{ error?: string }> {
  const { supabase, uid } = await member();
  const { error } = await supabase
    .from("consents")
    .update({ privacy_version: PRIVACY_VERSION, terms_version: TERMS_VERSION })
    .eq("user_id", uid);
  if (error) {
    console.error("consent: policy update", error.code);
    return { error: app.policyUpdate.failed };
  }
  return {};
}
