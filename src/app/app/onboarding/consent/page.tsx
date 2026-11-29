import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsentForm } from "@/components/onboarding/ConsentForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const C = app.onboarding.steps.consent;
export const metadata: Metadata = { title: C.title };

async function Body() {
  const { position } = await loadOnboarding();
  guard(position, "consent");
  return <ConsentForm />;
}
export default function Page() {
  return (
    <StepFrame step="consent" title={C.title} lead={C.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
