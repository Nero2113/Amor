import { safetyFlags } from "@/lib/safety/patterns";
import app from "@/content/app.json";

type Result<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };
const A = app.onboarding.steps.about;

/** Is `iso` a real calendar date (YYYY-MM-DD)? */
function realDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toISOString().slice(0, 10) === iso ? d : null;
}

/** Age in whole years on `today` (UTC dates). */
export function ageOn(dob: Date, today: Date) {
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const m = today.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

export function validateAbout(
  input: { firstName: string; dob: string; gender: string; interestedIn: string },
  today = new Date(),
): Result<{ first_name: string; dob: string; gender: "woman" | "man"; interested_in: string[] }> {
  const errors: Record<string, string> = {};
  const first_name = input.firstName.trim().replace(/\s+/g, " ");
  if (first_name.length < 1 || first_name.length > 40) errors.firstName = "Enter your first name.";
  const dob = realDate(input.dob);
  if (!dob) errors.dob = "Enter your date of birth.";
  else if (ageOn(dob, today) < 18) errors.dob = A.dobError;
  else if (ageOn(dob, today) > 100) errors.dob = "Enter your date of birth.";
  const gender = input.gender === "woman" || input.gender === "man" ? input.gender : null;
  if (!gender) errors.gender = "Choose one.";
  const interested_in =
    { women: ["women"], men: ["men"], everyone: ["men", "women"] }[input.interestedIn] ?? null;
  if (!interested_in) errors.interestedIn = "Choose one.";
  if (Object.keys(errors).length || !gender || !interested_in) return { ok: false, errors };
  return { ok: true, value: { first_name, dob: input.dob, gender, interested_in } };
}

type PromptItem = { promptId?: number; ownQuestion?: string; answer: string };
export type PromptRowIn =
  | { position: number; prompt_id: number; answer: string }
  | { position: number; own_question: string; answer: string };
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|ng|net|org|io|me)\b)/i;

/** 3 prompts: each one from the list (different ones), or one question you wrote yourself
 *  (10 to 80 characters, no links, phone numbers or money). Answers are 1 to 300 characters. */
export function validatePrompts(items: PromptItem[]): Result<PromptRowIn[]> {
  if (items.length !== 3) return { ok: false, errors: { prompts: "Answer 3 prompts." } };
  const own = items.filter((i) => i.ownQuestion !== undefined);
  if (own.length > 1)
    return { ok: false, errors: { prompts: "You can write one of your own questions." } };
  for (const o of own) {
    const q = o.ownQuestion!.trim();
    if (q.length < 10 || q.length > 80)
      return { ok: false, errors: { prompts: "Your question needs 10 to 80 characters." } };
    if (LINK.test(q) || safetyFlags(q).length)
      return {
        ok: false,
        errors: { prompts: "Keep links, phone numbers and money out of your question." },
      };
  }
  const listed = items.filter((i) => i.ownQuestion === undefined);
  if (listed.some((i) => !Number.isInteger(i.promptId) || i.promptId! < 1))
    return { ok: false, errors: { prompts: "Choose a prompt for each answer." } };
  if (new Set(listed.map((i) => i.promptId)).size !== listed.length)
    return { ok: false, errors: { prompts: "Choose 3 different prompts." } };
  const out: PromptRowIn[] = items.map((t, i) =>
    t.ownQuestion !== undefined
      ? { position: i + 1, own_question: t.ownQuestion.trim(), answer: t.answer.trim() }
      : { position: i + 1, prompt_id: t.promptId!, answer: t.answer.trim() },
  );
  if (out.some((o) => o.answer.length < 1 || o.answer.length > 300))
    return { ok: false, errors: { prompts: "Each answer needs 1 to 300 characters." } };
  return { ok: true, value: out };
}

export function validateCity(name: string): Result<string> {
  const v = name.trim().replace(/\s+/g, " ");
  return v.length >= 2 && v.length <= 60
    ? { ok: true, value: v }
    : { ok: false, errors: { city: "Enter your city." } };
}
