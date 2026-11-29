import { redirect } from "next/navigation";
import { Suspense } from "react";
import { loadOnboarding } from "@/lib/onboarding/data";

/** /onboarding: send people to the step they're on (or into the app if they've finished). */
async function Resume() {
  const { position } = await loadOnboarding();
  redirect(position === "done" ? "/discover" : `/onboarding/${position}`);
  return null;
}
export default function OnboardingStart() {
  return (
    <Suspense fallback={<main className="bg-doodle-light min-h-dvh bg-app" />}>
      <Resume />
    </Suspense>
  );
}
