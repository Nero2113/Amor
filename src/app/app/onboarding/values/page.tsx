import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { ValuesForm } from "@/components/onboarding/ValuesForm";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import { loadMyValues, loadValues } from "@/lib/values/data";

const V = app.onboarding.steps.values;
export const metadata: Metadata = { title: V.title };

async function Body() {
  const { position, supabase, uid } = await loadOnboarding();
  guard(position, "values");
  const [questions, mine] = await Promise.all([loadValues(supabase), loadMyValues(supabase, uid)]);
  return <ValuesForm questions={questions} initial={mine} next="onboarding" />;
}
export default function Page() {
  return (
    <StepFrame step="values" title={V.title} lead={V.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
