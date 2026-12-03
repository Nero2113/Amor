import { connection } from "next/server";
import { loadDatePlan } from "@/lib/dates/data";
import type { DatePlan } from "@/lib/dates/types";
import { createServerClient } from "@/lib/supabase/server";
import { DateCard } from "./DateCard";

/** A set date whose chat you ended (block or report) stays here, read-only, until a day after. */
export async function KeptDates() {
  await connection();
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("my_kept_dates");
  if (error || !data?.length) return null;
  const plans = (
    await Promise.all(
      (data as { match_id: string }[]).map((r) =>
        loadDatePlan(supabase, r.match_id).catch(() => null),
      ),
    )
  ).filter((p): p is DatePlan => !!p);
  if (!plans.length) return null;
  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-3">
      {plans.map((p) => (
        <DateCard key={p.id} plan={p} />
      ))}
    </div>
  );
}
