import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { Picks } from "./pick";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;
/** side: offered only as a love, only as a can't-stand, or either. */
/** official: false for a member's own item (added when something was missing); missing means
 *  it's on the main list. */
export type Taste = {
  id: string;
  label: string;
  emoji: string;
  side: "love" | "hate" | "both";
  official?: boolean;
};

/** The list to pick from, in its set order: the main list, plus members' own items that you
 *  added or picked (other people's own items stay off your list until staff add them). */
export async function loadTastes(supabase: Supabase, uid: string): Promise<Taste[]> {
  const cols = "id, label, emoji, side, official";
  const [main, picked] = await Promise.all([
    supabase.from("tastes").select(cols).eq("active", true).eq("official", true).order("position"),
    supabase.from("profile_tastes").select("taste_id").eq("user_id", uid),
  ]);
  // Before the custom-loves migration is applied (no `official` column yet): the plain list.
  if (main.error?.code === "42703") {
    const old = await supabase
      .from("tastes")
      .select("id, label, emoji, side")
      .eq("active", true)
      .order("position");
    if (old.error) throw new Error(`tastes: could not read the list (${old.error.code})`);
    return (old.data ?? []) as Taste[];
  }
  if (main.error) throw new Error(`tastes: could not read the list (${main.error.code})`);
  if (picked.error) throw new Error(`tastes: could not read picks (${picked.error.code})`);
  // Ids are slugs and uid a uuid, so they're safe inside the filter.
  const ids = (picked.data ?? []).map((r) => r.taste_id).filter((id) => /^[a-z0-9-]+$/.test(id));
  const own = await supabase
    .from("tastes")
    .select(cols)
    .eq("active", true)
    .eq("official", false)
    .or(`created_by.eq.${uid}${ids.length ? `,id.in.(${ids.join(",")})` : ""}`)
    .order("created_at");
  if (own.error) throw new Error(`tastes: could not read your own items (${own.error.code})`);
  return [...(main.data ?? []), ...(own.data ?? [])] as Taste[];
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
