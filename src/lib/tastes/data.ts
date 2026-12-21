import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { Picks } from "./pick";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;
/** side: offered only as a love, only as a can't-stand, or either. */
export type Taste = { id: string; label: string; emoji: string; side: "love" | "hate" | "both" };

/** The list to pick from, in its set order. */
export async function loadTastes(supabase: Supabase): Promise<Taste[]> {
  const { data, error } = await supabase
    .from("tastes")
    .select("id, label, emoji, side")
    .eq("active", true)
    .order("position");
  if (error) throw new Error(`tastes: could not read the list (${error.code})`);
  return (data ?? []) as Taste[];
}

/** Someone's picks (row security decides whether you may see them). */
export async function loadPicks(supabase: Supabase, uid: string): Promise<Picks> {
  const { data, error } = await supabase
    .from("profile_tastes")
    .select("taste_id, kind")
    .eq("user_id", uid);
  if (error) throw new Error(`tastes: could not read picks (${error.code})`);
  const rows = data ?? [];
  return {
    loves: rows.filter((r) => r.kind === "love").map((r) => r.taste_id),
    hates: rows.filter((r) => r.kind === "hate").map((r) => r.taste_id),
  };
}
