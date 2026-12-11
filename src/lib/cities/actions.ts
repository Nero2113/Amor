"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import type { StepState } from "@/lib/onboarding/actions";
import { createServerClient } from "@/lib/supabase/server";
import { isCityId } from "./types";

/** A waitlisted ("Somewhere else") member whose city is now on Amor picks their area: they join that city.
 *  The database only lets a member change city this way from "elsewhere" (moves go through support). */
export async function pickAreaAction(_prev: StepState, form: FormData): Promise<StepState> {
  const areaId = Number(form.get("areaId"));
  const cityId = form.get("cityId");
  if (!isCityId(cityId) || !Number.isInteger(areaId) || areaId < 1)
    return { error: app.onboarding.steps.area.error };
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in");
  const { data: done, error } = await supabase
    .from("profiles")
    .update({ city_id: cityId, area_id: areaId })
    .eq("id", uid)
    .eq("city_id", "elsewhere")
    .select("id");
  if (error || !done?.length) {
    console.error("cities: pick area", error?.code);
    return { error: "We couldn't save that just now. Try again in a moment." };
  }
  await supabase.from("city_waitlist").delete().eq("user_id", uid);
  redirect("/discover");
}
