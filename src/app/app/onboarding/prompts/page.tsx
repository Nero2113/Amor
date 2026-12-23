import type { Metadata } from "next";
import { Suspense } from "react";
import { PromptsForm } from "@/components/onboarding/PromptsForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import { loadPromptChoices } from "@/lib/onboarding/prompt-choices";

const P = app.onboarding.steps.prompts;
export const metadata: Metadata = { title: P.title };

async function Body() {
  const { position, profile, supabase, uid } = await loadOnboarding();
  guard(position, "prompts");
  const { offered, initial } = await loadPromptChoices(supabase, uid, profile?.city_id);
  return <PromptsForm prompts={offered} initial={initial} />;
}
export default function Page() {
  return (
    <StepFrame step="prompts" title={P.title} lead={P.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
