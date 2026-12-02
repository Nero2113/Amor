"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { createServerClient } from "@/lib/supabase/server";
import type { ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import { loadScrapbook } from "@/lib/profile/data";
import { loadDeck, type DeckCard } from "./deck";
import { parseAgeRange } from "./prefs";

export type PrefsState = { error?: string; saved?: boolean };

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fdiscover");
  return { supabase, uid };
}

/** Save the deck's age range (the filters card). */
export async function saveDiscoveryPrefs(_prev: PrefsState, form: FormData): Promise<PrefsState> {
  const r = parseAgeRange(String(form.get("ageMin") ?? ""), String(form.get("ageMax") ?? ""));
  if (!r.ok) return { error: r.error };
  const { supabase, uid } = await member();
  const { error } = await supabase
    .from("discovery_prefs")
    .upsert({ user_id: uid, age_min: r.value.ageMin, age_max: r.value.ageMax });
  if (error) {
    console.error(`discover: preferences not saved (${error.code})`);
    return { error: "We couldn't save that just now. Try again in a moment." };
  }
  revalidatePath("/app/discover");
  return { saved: true };
}

export type SwipeResult = {
  /** It's a match: they had already liked you. */
  matched?: { matchId: string };
  /** Today's 50 likes are used (passes still work). */
  limit?: true;
  /** Today's free Super Like is used (plain likes still work). */
  superLimit?: true;
  /** They're no longer available (paused, deleted, hidden): the card just goes. */
  gone?: true;
  error?: string;
};
const TRY_AGAIN = "That didn't go through. Check your connection and try again.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Like someone, optionally with a note (1-140 characters). The database applies every rule. */
export async function likeAction(id: string, note?: string): Promise<SwipeResult> {
  return sendLike("like_user", id, note);
}

/** Super Like someone (1 free a Lagos day, on top of the 50 likes), optionally with a note.
 *  They see it at the very top of their deck. */
export async function superLikeAction(id: string, note?: string): Promise<SwipeResult> {
  return sendLike("super_like_user", id, note);
}

async function sendLike(
  fn: "like_user" | "super_like_user",
  id: string,
  note?: string,
): Promise<SwipeResult> {
  if (!UUID.test(id)) return { gone: true };
  const { supabase, uid } = await member();
  const { data, error } = await supabase.rpc(fn, {
    target: id,
    ...(note?.trim() ? { note: note.trim() } : {}),
  });
  if (error) {
    if (error.code === "P0002") return { gone: true };
    if (error.code === "P0001") return fn === "like_user" ? { limit: true } : { superLimit: true };
    if (error.code === "23514") return { error: "A note can be up to 140 characters." };
    console.error(`discover: like failed (${error.code})`);
    return { error: TRY_AGAIN };
  }
  const r = data as { matched: boolean; match_id: string | null };
  if (r.matched && r.match_id) {
    // The liker sees the moment now; the other person gets a push (if they allow it).
    const { data: me } = await supabase
      .from("profiles")
      .select("first_name")
      .eq("id", uid)
      .maybeSingle();
    await notify(id, "match", {
      title: app.push.match.title,
      body: app.push.match.body.replace("{name}", me?.first_name ?? "Someone"),
      url: "/discover",
    });
    return { matched: { matchId: r.match_id } };
  }
  return {};
}

export async function passAction(id: string): Promise<SwipeResult> {
  if (!UUID.test(id)) return { gone: true };
  const { supabase } = await member();
  const { error } = await supabase.rpc("pass_user", { target: id });
  if (error) {
    if (error.code === "P0002") return { gone: true };
    console.error(`discover: pass failed (${error.code})`);
    return { error: TRY_AGAIN };
  }
  return {};
}

/** Bring back today's most recent pass (3 a day), with their card. */
export async function rewindAction(): Promise<{ card?: DeckCard; error?: string }> {
  const { supabase } = await member();
  const { data, error } = await supabase.rpc("rewind_pass");
  if (error) {
    if (error.code === "P0001") return { error: app.discover.deck.rewindLimit };
    if (error.code === "P0003") return { error: app.discover.deck.rewindNone };
    console.error(`discover: rewind failed (${error.code})`);
    return { error: TRY_AGAIN };
  }
  const [card] = await loadDeck(supabase, 1, data as string);
  return card ? { card } : { error: app.discover.deck.rewindNone };
}

/** More cards for the deck (those already on screen are left out). */
export async function moreCardsAction(onScreen: string[]): Promise<DeckCard[]> {
  const { supabase } = await member();
  const shown = new Set(onScreen);
  return (await loadDeck(supabase, 20 + shown.size)).filter((c) => !shown.has(c.id)).slice(0, 20);
}

/** Someone's full scrapbook for the profile sheet (row security decides if they're visible). */
export async function profileAction(id: string): Promise<ScrapbookProfile | null> {
  if (!UUID.test(id)) return null;
  const { supabase } = await member();
  try {
    return await loadScrapbook(supabase, id);
  } catch (e) {
    console.error(e);
    return null;
  }
}
