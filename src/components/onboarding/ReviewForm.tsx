"use client";

import { useActionState } from "react";
import app from "@/content/app.json";
import { finishOnboarding } from "@/lib/onboarding/actions";
import { FormError, SubmitButton } from "./SubmitButton";

export function ReviewForm() {
  const [state, action] = useActionState(finishOnboarding, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <FormError message={state.error} />
      <SubmitButton>{app.onboarding.steps.review.cta}</SubmitButton>
    </form>
  );
}
