import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AreaForm } from "@/components/onboarding/AreaForm";
import { SAMPLE_AREAS } from "@/components/onboarding/sample-areas";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { isCityId } from "@/lib/cities/types";

const R = app.onboarding.steps.area;
export const metadata: Metadata = { title: R.title, robots: { index: false } };

async function Form({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; elsewhere?: string; cities?: string }>;
}) {
  const q = await searchParams;
  const city = isCityId(q.city) ? q.city : "lagos";
  const cities = q.cities?.split(",").filter(isCityId);
  return (
    <AreaForm
      areas={SAMPLE_AREAS}
      initialCity={city}
      initialAreaId={null}
      startElsewhere={q.elsewhere === "1"}
      cities={cities?.length ? cities : undefined}
    />
  );
}

/** Design preview of onboarding's area step (?city=abuja, ?elsewhere=1), with a sample list of areas.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function Page({ searchParams }: PageProps<"/app/design/area">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <main className="bg-doodle-light min-h-dvh bg-app px-4 pt-3 pb-8">
      <StepFrame step="area" title={R.title} lead={R.body}>
        <Suspense>
          <Form
            searchParams={
              searchParams as Promise<{ city?: string; elsewhere?: string; cities?: string }>
            }
          />
        </Suspense>
      </StepFrame>
    </main>
  );
}
