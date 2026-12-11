import { connection } from "next/server";
import { myCity } from "@/lib/cities/data";
import { answerCheckinAction } from "@/lib/dates/actions";
import { createServerClient } from "@/lib/supabase/server";
import { HomeSafe, type Checkin } from "./HomeSafe";

/** "Home safe?" for your dates that ended in the last day and that you haven't answered. */
export async function HomeSafeBanner() {
  await connection();
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("my_checkins");
  if (error || !data?.length) return null;
  const checkins: Checkin[] = (
    data as { plan_id: string; other_name: string; spot_name: string }[]
  ).map((r) => ({
    planId: r.plan_id,
    otherName: r.other_name,
    spotName: r.spot_name,
  }));
  const city = await myCity(supabase);
  return <HomeSafe checkins={checkins} answer={answerCheckinAction} cityId={city.id} />;
}
