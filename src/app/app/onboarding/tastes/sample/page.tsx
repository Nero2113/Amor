import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { TastesForm } from "@/components/onboarding/TastesForm";
import app from "@/content/app.json";
import { SAMPLE_TASTES } from "@/lib/tastes/sample";

export const metadata: Metadata = { title: "Loves preview", robots: { index: false } };

/** The loves / can't-stand step for design reviews: picking works, saving doesn't.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function TastesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const T = app.onboarding.steps.tastes;
  return (
    <StepFrame step="tastes" title={T.title} lead={T.body}>
      <TastesForm
        tastes={SAMPLE_TASTES}
        initial={{ loves: [], hates: [] }}
        next="onboarding"
        preview
      />
    </StepFrame>
  );
}
