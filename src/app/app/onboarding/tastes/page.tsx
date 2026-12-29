import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { TastesForm } from "@/components/onboarding/TastesForm";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import { loadPicks, loadTastes } from "@/lib/tastes/data";

const T = app.onboarding.steps.tastes;
export const metadata: Metadata = { title: T.title };

async function Body() {
  const { position, supabase, uid } = await loadOnboarding();
  guard(position, "tastes");
  const [tastes, picks] = await Promise.all([loadTastes(supabase, uid), loadPicks(supabase, uid)]);
  return <TastesForm tastes={tastes} initial={picks} next="onboarding" />;
}
export default function Page() {
  return (
    <StepFrame step="tastes" title={T.title} lead={T.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
