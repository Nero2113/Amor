"use server";

import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";

export type OwnTasteRow = { id: string; label: string; emoji: string; uses: number };

/** Staff: members' own loves and can't-stands, most picked first (not-found for anyone else). */
export async function loadOwnTastesForReview(): Promise<OwnTasteRow[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("custom_tastes_for_review");
  if (error) notFound();
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    label: String(r.label),
    emoji: String(r.emoji),
    uses: Number(r.uses),
  }));
}

/** Staff: put one on the main list for everyone, or hide it (it comes off every profile). */
export async function reviewOwnTasteAction(
  id: string,
  decision: "add" | "hide",
): Promise<{ ok: boolean }> {
  if (decision !== "add" && decision !== "hide") return { ok: false };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("review_custom_taste", { taste: id, decision });
  if (error) console.error(`tastes: review failed (${error.code})`);
  return { ok: !error };
}
