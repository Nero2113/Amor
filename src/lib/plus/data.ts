import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { PlusOffer, PlusPerks, PlusStatus } from "./types";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

export const NO_PLUS: PlusStatus = {
  active: false,
  endsAt: null,
  autoRenew: false,
  cardLabel: null,
  inGrace: false,
  graceUntil: null,
  cardRefused: false,
};

export async function loadPlus(supabase: Supabase): Promise<PlusStatus> {
  const { data } = await supabase.rpc("my_plus");
  const r = ((data ?? []) as Record<string, unknown>[])[0];
  if (!r) return NO_PLUS;
  return {
    active: !!r.active,
    endsAt: (r.ends_at as string | null) ?? null,
    autoRenew: !!r.auto_renew,
    cardLabel: (r.card_label as string | null) ?? null,
    inGrace: !!r.in_grace,
    graceUntil: (r.grace_until as string | null) ?? null,
    cardRefused: !!r.card_refused,
  };
}

export async function loadPerks(supabase: Supabase): Promise<PlusPerks> {
  const { data } = await supabase.rpc("my_plus_perks");
  const r = ((data ?? []) as Record<string, unknown>[])[0];
  return {
    superLikesLeft: Number(r?.super_likes_left ?? 0),
    boostLeft: !!r?.boost_left,
    boostEndsAt: (r?.boost_ends_at as string | null) ?? null,
    incognito: !!r?.incognito,
  };
}

export async function loadLikesCount(supabase: Supabase): Promise<number> {
  const { data } = await supabase.rpc("likes_you_count");
  return Number(data ?? 0);
}

export async function loadOffer(supabase: Supabase): Promise<PlusOffer> {
  const { data: price } = await supabase.rpc("plus_price");
  const priceKobo = Number(price ?? 0);
  const { data } = await supabase.rpc("checkout_amount", { p_price: priceKobo });
  return { priceKobo, amountKobo: Number(data ?? 0) };
}

/** Discover's Amor Plus filters (kept even while Plus is off). */
export async function loadPlusFilters(supabase: Supabase) {
  const { data } = await supabase.rpc("my_plus_filters");
  const r = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  return {
    verifiedOnly: !!r?.verified_only,
    heightMin: (r?.height_min_in as number | null) ?? null,
    heightMax: (r?.height_max_in as number | null) ?? null,
    hasMedia: !!r?.has_media,
    closeValues: !!r?.close_values,
  };
}
