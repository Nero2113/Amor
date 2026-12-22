import { offeredPrompts } from "@/lib/onboarding/prompts";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PromptsForm } from "@/components/onboarding/PromptsForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const P = app.onboarding.steps.prompts;
export const metadata: Metadata = { title: P.title };

async function Body() {
  const { position, profile, supabase, uid } = await loadOnboarding();
  guard(position, "prompts");
  const [prompts, answers] = await Promise.all([
    supabase
      .from("prompts")
      .select("id, text, active, city_scope, owner")
      .or(`owner.is.null,owner.eq.${uid}`)
      .order("id"),
    supabase
      .from("prompt_answers")
      .select("position, prompt_id, answer")
      .eq("user_id", uid)
      .order("position"),
  ]);
  if (prompts.error) throw new Error(`onboarding: could not read prompts (${prompts.error.code})`);
  const offered = offeredPrompts(
    prompts.data ?? [],
    (answers.data ?? []).map((a) => a.prompt_id),
    profile?.city_id,
  );
  // Their own question comes back as their question, not as a pick from the list.
  const own = new Map((prompts.data ?? []).filter((p) => p.owner).map((p) => [p.id, p.text]));
  const initial = (answers.data ?? []).map((a) =>
    own.has(a.prompt_id) ? { ...a, own_question: own.get(a.prompt_id)! } : a,
  );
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
