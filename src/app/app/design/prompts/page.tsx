import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PromptsForm } from "@/components/onboarding/PromptsForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Prompts preview", robots: { index: false } };

/** The current prompt list, read from its migration so the preview matches the database. */
function samplePrompts() {
  const sql = readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261221000002_new_prompts.sql"),
    "utf8",
  );
  const texts = [...sql.matchAll(/^ {2}'((?:[^']|'')+)',?$/gm)].map((m) =>
    m[1]!.replace(/''/g, "'"),
  );
  return [{ id: 1, text: "My perfect Lagos Saturday looks like…" }].concat(
    texts.map((text, i) => ({ id: i + 2, text })),
  );
}

/** Onboarding's prompts step with the real prompt list, for design reviews and tests. Nothing is
 *  saved. Hidden in production unless SHOW_DESIGN=1. */
export default function PromptsPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const P = app.onboarding.steps.prompts;
  return (
    <main className="bg-doodle-light min-h-dvh bg-app px-4 pt-3 pb-8">
      <StepFrame step="prompts" title={P.title} lead={P.body}>
        <PromptsForm prompts={samplePrompts()} initial={[]} />
      </StepFrame>
    </main>
  );
}
