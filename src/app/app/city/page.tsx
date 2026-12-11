import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AreaForm, type AreaOption } from "@/components/onboarding/AreaForm";
import { StepFrame } from "@/components/onboarding/StepFrame";
import app from "@/content/app.json";
import { pickAreaAction } from "@/lib/cities/actions";
import { loadCityStatus } from "@/lib/cities/data";
import { CITY_IDS } from "@/lib/cities/types";
import { createServerClient } from "@/lib/supabase/server";

const R = app.onboarding.steps.area;
export const metadata: Metadata = { title: R.title, robots: { index: false } };

/** For members on the "Somewhere else" waitlist whose city is now on Amor: pick your area there. */
async function Body() {
  await connection();
  const supabase = await createServerClient();
  const status = await loadCityStatus(supabase);
  if (!status) notFound();
  if (status.cityId !== "elsewhere") redirect("/discover");
  // Only the city they typed, and cities that are open (the database checks this too).
  const { data: open } = await supabase.from("cities").select("id").eq("active", true);
  const cities = CITY_IDS.filter(
    (c) => c === status.suggestedCity || (open ?? []).some((o: { id: string }) => o.id === c),
  );
  const { data, error } = await supabase
    .from("areas")
    .select("id, name, lat, lng, city_id")
    .in("city_id", [...CITY_IDS])
    .order("name");
  if (error) throw new Error(`cities: could not read areas (${error.code})`);
  const areas: AreaOption[] = (data ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    lat: a.lat,
    lng: a.lng,
    cityId: a.city_id,
  }));
  return (
    <AreaForm
      areas={areas}
      initialCity={status.suggestedCity ?? "lagos"}
      initialAreaId={null}
      save={pickAreaAction}
      allowElsewhere={false}
      cities={cities}
    />
  );
}

export default function Page() {
  return (
    <main className="bg-doodle-light min-h-dvh bg-app px-4 pt-3 pb-8">
      <StepFrame step="area" title={R.title} lead={R.body} back="/discover">
        <Suspense>
          <Body />
        </Suspense>
      </StepFrame>
    </main>
  );
}
