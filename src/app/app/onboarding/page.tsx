import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FINISHED, loadOnboarding } from "@/lib/onboarding/data";

/** /onboarding: send people to the step they're on (or into the app if they've finished). */
async function Resume() {
  const { position } = await loadOnboarding();
  redirect(position === "done" ? FINISHED : `/onboarding/${position}`);
  return null;
}
export default function OnboardingStart() {
  return (
    <Suspense>
      <Resume />
    </Suspense>
  );
}
