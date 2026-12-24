"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { paystack } from "@/lib/payments/paystack";
import { appUrl } from "@/lib/site/urls";
import { createServerClient } from "@/lib/supabase/server";
import { loadSuperLikesLeft } from "./data";
import type { SuperLikesLeft } from "./types";

const S = app.superPack;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/sign-in?next=%2Fplus");
  return { supabase, email: typeof claims.email === "string" ? claims.email : null };
}

/** Opens Paystack's checkout for 10 extra Super Likes this week (₦5,000 + the card fee). */
export async function superPackCheckoutAction(): Promise<{ url?: string; error?: string }> {
  const { supabase, email } = await member();
  if (!email) return { error: app.mixers.needEmail };
  const { data, error } = await supabase.rpc("start_super_pack_checkout");
  if (error)
    return {
      error: error.code === "P0001" ? S.alreadyOpen : error.code === "42501" ? S.cantBuy : S.failed,
    };
  const row = ((data ?? []) as { reference: string; amount_kobo: number }[])[0];
  if (!row) return { error: S.failed };
  try {
    const { authorizationUrl } = await paystack().initialize({
      email,
      amountKobo: row.amount_kobo,
      reference: row.reference,
      callbackUrl: appUrl(`/plus?pack=${row.reference}#super-likes`),
      cardOnly: false,
    });
    return { url: authorizationUrl };
  } catch (e) {
    console.error(`super pack checkout: ${(e as Error).message}`);
    return { error: app.mixers.paystackDown };
  }
}

export async function superLikesLeftAction(): Promise<SuperLikesLeft> {
  const { supabase } = await member();
  return loadSuperLikesLeft(supabase);
}
