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

export function validatePrompts(
  items: { promptId: number; answer: string }[],
): Result<{ position: number; prompt_id: number; answer: string }[]> {
  if (items.length !== 3) return { ok: false, errors: { prompts: "Answer 3 prompts." } };
  if (items.some((i) => !Number.isInteger(i.promptId) || i.promptId < 1))
    return { ok: false, errors: { prompts: "Choose a prompt for each answer." } };
  if (new Set(items.map((i) => i.promptId)).size !== 3)
    return { ok: false, errors: { prompts: "Choose 3 different prompts." } };
  const out = items.map((t, i) => ({
    position: i + 1,
    prompt_id: t.promptId,
    answer: t.answer.trim(),
  }));
  if (
    out.some((o) => o.answer.length < 1 || o.answer.length > 300 || !Number.isInteger(o.prompt_id))
  )
    return { ok: false, errors: { prompts: "Each answer needs 1 to 300 characters." } };
  return { ok: true, value: out };
}

export function validateCity(name: string): Result<string> {
  const v = name.trim().replace(/\s+/g, " ");
  return v.length >= 2 && v.length <= 60
    ? { ok: true, value: v }
    : { ok: false, errors: { city: "Enter your city." } };
}
