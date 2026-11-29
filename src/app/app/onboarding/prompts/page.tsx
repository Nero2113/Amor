import type { Metadata } from "next";
import { Suspense } from "react";
import { PromptsForm } from "@/components/onboarding/PromptsForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const P = app.onboarding.steps.prompts;
export const metadata: Metadata = { title: P.title };

async function Body() {
  const { position, supabase, uid } = await loadOnboarding();
  guard(position, "prompts");
  const [prompts, answers] = await Promise.all([
    supabase.from("prompts").select("id, text").eq("active", true).order("id"),
    supabase
      .from("prompt_answers")
      .select("position, prompt_id, answer")
      .eq("user_id", uid)
      .order("position"),
  ]);
  if (prompts.error) throw new Error(`onboarding: could not read prompts (${prompts.error.code})`);
  return <PromptsForm prompts={prompts.data ?? []} initial={answers.data ?? []} />;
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
