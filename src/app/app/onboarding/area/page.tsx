import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaForm } from "@/components/onboarding/AreaForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const R = app.onboarding.steps.area;
export const metadata: Metadata = { title: R.title };

async function Body() {
  const { position, profile, supabase } = await loadOnboarding();
  guard(position, "area");
  const { data: areas, error } = await supabase
    .from("areas")
    .select("id, name, lat, lng")
    .eq("city_id", "lagos")
    .order("name");
  if (error) throw new Error(`onboarding: could not read areas (${error.code})`);
  return <AreaForm areas={areas ?? []} initialAreaId={profile?.area_id ?? null} />;
}
export default function Page() {
  return (
    <StepFrame step="area" title={R.title} lead={R.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
