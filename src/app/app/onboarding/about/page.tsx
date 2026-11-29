import type { Metadata } from "next";
import { Suspense } from "react";
import { AboutForm } from "@/components/onboarding/AboutForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const A = app.onboarding.steps.about;
export const metadata: Metadata = { title: A.title };

async function Body() {
  const { position, profile } = await loadOnboarding();
  guard(position, "about");
  const interested = profile?.interested_in ?? [];
  return (
    <AboutForm
      initial={
        profile
          ? {
              firstName: profile.first_name,
              dob: profile.dob,
              gender: profile.gender,
              interestedIn: interested.length === 2 ? "everyone" : (interested[0] ?? ""),
            }
          : undefined
      }
    />
  );
}
export default function Page() {
  return (
    <StepFrame step="about" title={A.title}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
