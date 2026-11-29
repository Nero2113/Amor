import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { PhotoBoard } from "@/components/photos/PhotoBoard";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";
import { loadPhotos } from "@/lib/photos/data";

const P = app.onboarding.steps.photos;
export const metadata: Metadata = { title: P.title };

async function Body() {
  const { position, supabase, uid } = await loadOnboarding();
  guard(position, "photos");
  return <PhotoBoard initial={await loadPhotos(supabase, uid)} />;
}
export default function Page() {
  return (
    <StepFrame step="photos" title={P.title} lead={P.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
