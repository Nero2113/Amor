import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import app from "@/content/app.json";
import { continueFrom } from "@/lib/onboarding/actions";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import { loadVoice } from "@/lib/voice/data";

const V = app.onboarding.steps.voice;
export const metadata: Metadata = { title: V.title };

async function Body() {
  const { position, profile, supabase, uid } = await loadOnboarding();
  guard(position, "voice");
  return (
    <VoiceRecorder
      initial={await loadVoice(supabase, uid)}
      name={profile?.first_name ?? ""}
      next={continueFrom.bind(null, "voice")}
    />
  );
}
export default function Page() {
  return (
    <StepFrame step="voice" title={V.title} lead={V.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
