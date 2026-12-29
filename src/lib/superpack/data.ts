import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import type { SuperLikesLeft, SuperPackOffer } from "./types";

type Client = Awaited<ReturnType<typeof createServerClient>>;
export const SUPER_PACK_PRICE_KOBO = 500000;

/** Extras left this week (and when the week ends). Before the database update: none. */
export async function loadSuperLikesLeft(supabase: Client): Promise<SuperLikesLeft> {
  const { data, error } = await supabase.rpc("my_super_likes");
  const r = ((data ?? []) as { extra_left: number; plus_left: number; week_ends_at: string }[])[0];
  if (error || !r) return { extraLeft: 0, weekEndsAt: null, plus: false };
  return { extraLeft: r.extra_left, weekEndsAt: r.week_ends_at, plus: r.plus_left > 0 };
}

/** ₦5,000 plus Paystack's fee, worked out by the database the same way as tickets and Plus. */
export async function loadSuperPackOffer(supabase: Client): Promise<SuperPackOffer> {
  const { data } = await supabase.rpc("checkout_amount", { p_price: SUPER_PACK_PRICE_KOBO });
  const amount = Number(data ?? SUPER_PACK_PRICE_KOBO);
  return {
    priceKobo: SUPER_PACK_PRICE_KOBO,
    feeKobo: amount - SUPER_PACK_PRICE_KOBO,
    amountKobo: amount,
  };
}
