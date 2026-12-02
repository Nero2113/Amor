/** The 10 onboarding steps, in order (design: "build your scrapbook"). */
export const STEPS = [
  "consent",
  "about",
  "area",
  "verify",
  "photos",
  "prompts",
  "tastes",
  "values",
  "voice",
  "review",
] as const;
export type Step = (typeof STEPS)[number];
export type Position = Step | "done";

const isStep = (s: string): s is Step => (STEPS as readonly string[]).includes(s);

/** Where someone is, from what they've saved (consent row + profile). */
export function currentStep({
  consented,
  profile,
}: {
  consented: boolean;
  profile: { onboarding_step: string; status: string } | null;
}): Position {
  // A finished profile is finished (the database only lets it finish with consent given).
  if (profile && profile.status !== "onboarding") return "done";
  if (!consented) return "consent";
  if (!profile) return "about";
  const saved = profile.onboarding_step;
  // A profile exists, so consent and about are done; an unknown value resumes at area.
  return isStep(saved) && STEPS.indexOf(saved) >= STEPS.indexOf("area") ? saved : "area";
}

export function nextStep(step: Step): Position {
  return STEPS[STEPS.indexOf(step) + 1] ?? "done";
}

/** People can revisit earlier steps, but not jump ahead of where they are. */
export function canOpen(requested: Step, current: Position): boolean {
  if (current === "done") return true;
  return STEPS.indexOf(requested) <= STEPS.indexOf(current);
}

export const stepNumber = (step: Step) => STEPS.indexOf(step) + 1;

/** The database refused to finish onboarding: which step fixes it (null if none does). */
export function stepToFix(message: string): Step | null {
  if (/things you love/.test(message)) return "tastes";
  if (/values questions/.test(message)) return "values";
  if (/prompts/.test(message)) return "prompts";
  if (/photo/.test(message)) return "photos";
  if (/Terms and Privacy/.test(message)) return "consent";
  return null;
}
