"use client";

import { useActionState, type ReactNode } from "react";
import type { StepState } from "@/lib/onboarding/actions";
import { FormError, SubmitButton } from "./SubmitButton";

/** A step with nothing to fill in: its content, then the taped "carry on" button (and any error). */
export function ContinueForm({
  action,
  cta,
  children,
}: {
  action: (prev: StepState) => Promise<StepState>;
  cta: string;
  children: ReactNode;
}) {
  const [state, run] = useActionState(action, {});
  return (
    <form action={run} className="flex flex-1 flex-col gap-5">
      {children}
      <div className="flex-1" />
      <FormError message={state.error} />
      <SubmitButton>{cta}</SubmitButton>
    </form>
  );
}
