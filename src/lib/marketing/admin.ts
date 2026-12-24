import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";

export type SourceRow = { source: string; signups: number; finished: number; lastAt: string };
export const PERIODS = ["7", "30", "all"] as const;
export type Period = (typeof PERIODS)[number];
export const toPeriod = (v: string | undefined): Period =>
  (PERIODS as readonly string[]).includes(v ?? "") ? (v as Period) : "30";

/** Sign-ups per tag for admins (not-found for anyone else; the database checks too). */
export async function loadSources(period: Period): Promise<SourceRow[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_signup_sources", {
    days: period === "all" ? null : Number(period),
  });
  if (error) notFound();
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    source: String(r.source),
    signups: Number(r.signups),
    finished: Number(r.finished),
    lastAt: String(r.last_at),
  }));
}
