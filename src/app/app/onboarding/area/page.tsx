import type { Metadata } from "next";
import { Suspense } from "react";
import { AreaForm, type AreaOption } from "@/components/onboarding/AreaForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { CITY_IDS, isCityId } from "@/lib/cities/types";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const R = app.onboarding.steps.area;
export const metadata: Metadata = { title: R.title };

async function Body() {
  const { position, profile, supabase } = await loadOnboarding();
  guard(position, "area");
  const { data: areas, error } = await supabase
    .from("areas")
    .select("id, name, lat, lng, city_id")
    .in("city_id", [...CITY_IDS])
    .order("name");
  if (error) throw new Error(`onboarding: could not read areas (${error.code})`);
  const options: AreaOption[] = (areas ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    lat: a.lat,
    lng: a.lng,
    cityId: a.city_id,
  }));
  const city = profile?.city_id;
  return (
    <AreaForm
      areas={options}
      initialCity={isCityId(city) ? city : "lagos"}
      initialAreaId={profile?.area_id ?? null}
    />
  );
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
