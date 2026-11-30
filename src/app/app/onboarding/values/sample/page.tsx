import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { ValuesForm } from "@/components/onboarding/ValuesForm";
import app from "@/content/app.json";
import { SAMPLE_VALUES } from "@/lib/values/sample";

export const metadata: Metadata = { title: "Values preview", robots: { index: false } };

/** The values step for design reviews: answering works, saving doesn't. Hidden in production
 *  unless SHOW_DESIGN=1. */
export default function ValuesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const V = app.onboarding.steps.values;
  return (
    <StepFrame step="values" title={V.title} lead={V.body}>
      <ValuesForm questions={SAMPLE_VALUES} initial={{}} next="onboarding" preview />
    </StepFrame>
  );
}
