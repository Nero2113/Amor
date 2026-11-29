import type { Metadata } from "next";
import { Suspense } from "react";
import { FallingHearts } from "@/components/onboarding/FallingHearts";
import { ReviewForm } from "@/components/onboarding/ReviewForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { ProfileScrapbook } from "@/components/profile/ProfileScrapbook";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import { loadScrapbook } from "@/lib/profile/data";

const R = app.onboarding.steps.review;
export const metadata: Metadata = { title: R.title };

async function Body() {
  const { position, supabase, uid } = await loadOnboarding();
  guard(position, "review");
  const profile = await loadScrapbook(supabase, uid);
  return (
    <div className="flex flex-1 flex-col gap-6">
      <FallingHearts />
      <ProfileScrapbook profile={profile ?? {}} />
      <ReviewForm />
    </div>
  );
}
export default function Page() {
  return (
    <StepFrame step="review" title={R.title} lead={R.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
