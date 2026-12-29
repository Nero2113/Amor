"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { skipStep } from "@/lib/onboarding/actions";
import type { Step } from "@/lib/onboarding/steps";

function SkipButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" disabled={pending}>
      {app.onboarding.skip}
    </Button>
  );
}

/** "Skip for now" under a step that can be filled in later from Edit profile. */
export function SkipStep({ step }: { step: Step }) {
  return (
    <form action={skipStep} className="flex flex-col items-center gap-1 pb-2">
      <input type="hidden" name="step" value={step} />
      <SkipButton />
      <p className="text-body-s text-ink-muted">{app.onboarding.skipNote}</p>
    </form>
  );
}
