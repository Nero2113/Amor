import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Voice preview", robots: { index: false } };

/** The voice step for design reviews and the prototype: recording and playback work here,
 *  saving doesn't. Hidden in production unless SHOW_DESIGN=1. */
export default function VoicePreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const V = app.onboarding.steps.voice;
  return (
    <StepFrame step="voice" title={V.title} lead={V.body}>
      <VoiceRecorder initial={null} name="Temi" />
    </StepFrame>
  );
}
