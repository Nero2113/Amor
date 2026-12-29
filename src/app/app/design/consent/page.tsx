import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConsentForm } from "@/components/onboarding/ConsentForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";

const C = app.onboarding.steps.consent;
export const metadata: Metadata = { title: C.title, robots: { index: false } };

/** Design preview of onboarding's consent step. Hidden in production unless SHOW_DESIGN=1. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <main className="bg-doodle-light min-h-dvh bg-app px-4 pt-3 pb-8">
      <StepFrame step="consent" title={C.title} lead={C.body}>
        <ConsentForm />
      </StepFrame>
    </main>
  );
}
