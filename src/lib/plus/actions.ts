"use server";

import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { likeAction, passAction } from "@/lib/discover/actions";
import { paystack } from "@/lib/payments/paystack";
import { appUrl } from "@/lib/site/urls";
import { createServerClient } from "@/lib/supabase/server";
import { loadPlus } from "./data";
import type { PlusStatus, Result } from "./types";

const P = app.plus;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/sign-in?next=%2Fplus");
  return { supabase, email: typeof claims.email === "string" ? claims.email : null };
}

/** Opens Paystack's checkout for a month of Plus; `auto` saves the card to renew automatically. */
export async function plusCheckoutAction(auto: boolean): Promise<{ url?: string; error?: string }> {
  const { supabase, email } = await member();
  if (!email) return { error: app.mixers.needEmail };
  const { data, error } = await supabase.rpc("start_plus_checkout", { p_auto: !!auto });
  if (error)
    return {
      error: error.code === "P0001" ? P.alreadyOpen : error.code === "42501" ? P.cantBuy : P.failed,
    };
  const row = ((data ?? []) as { reference: string; amount_kobo: number }[])[0];
  if (!row) return { error: P.failed };
  try {
    const { authorizationUrl } = await paystack().initialize({
      email,
      amountKobo: row.amount_kobo,
      reference: row.reference,
      callbackUrl: appUrl(`/plus?paid=${row.reference}`),
      cardOnly: !!auto,
    });
    return { url: authorizationUrl };
  } catch (e) {
    console.error(`plus checkout: ${(e as Error).message}`);
    return { error: app.mixers.paystackDown };
  }
}

export async function cancelPlusAction(): Promise<Result> {
  const { supabase } = await member();
  const { error } = await supabase.rpc("cancel_plus");
  return error ? { error: P.failed } : {};
}

export async function plusStatusAction(): Promise<PlusStatus> {
  const { supabase } = await member();
  return loadPlus(supabase);
}

export async function plusPaymentAction(reference: string): Promise<string | null> {
  if (!/^amor_[0-9a-f]{32}$/.test(reference)) return null;
  const { supabase } = await member();
  const { data } = await supabase.rpc("my_purchases");
  return (
    ((data ?? []) as { reference: string; status: string }[]).find((p) => p.reference === reference)
      ?.status ?? null
  );
}

export async function boostAction(): Promise<{ endsAt?: string; error?: string }> {
  const { supabase } = await member();
  const { data, error } = await supabase.rpc("boost_me");
  if (error) return { error: error.code === "P0001" ? P.boost.used : P.boost.needPlus };
  return { endsAt: String(data) };
}

export async function likeBackAction(id: string): Promise<{ matchId?: string; error?: string }> {
  if (!UUID.test(id)) return { error: P.failed };
  const r = await likeAction(id);
  return "error" in r && r.error
    ? { error: r.error }
    : { matchId: (r as { matchId?: string }).matchId };
}

export async function passLikerAction(id: string): Promise<Result> {
  if (!UUID.test(id)) return { error: P.failed };
  const r = await passAction(id);
  return "error" in r && r.error ? { error: r.error } : {};
}

/** Incognito on or off (turning it on needs Amor Plus). */
export async function setIncognitoAction(on: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("set_incognito", { p_on: on === true });
  if (error) {
    console.error(`plus: could not set incognito (${error.code})`);
    return { error: app.settings.incognito.failed };
  }
  return {};
}

/** Discover's Amor Plus filters. */
export async function savePlusFiltersAction(f: {
  verifiedOnly: boolean;
  heightMin: number | null;
  heightMax: number | null;
  hasMedia: boolean;
  closeValues: boolean;
}): Promise<Result> {
  const h = (n: number | null) =>
    typeof n === "number" && Number.isInteger(n) && n >= 54 && n <= 84 ? n : null;
  let min = h(f.heightMin);
  let max = h(f.heightMax);
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("save_plus_filters", {
    p_verified: false, // no "Verified only" until NIN checks are live (nobody is verified yet)
    p_height_min: min,
    p_height_max: max,
    p_has_media: f.hasMedia === true,
    p_close_values: f.closeValues === true,
  });
  if (error) {
    console.error(`plus: could not save filters (${error.code})`);
    return { error: app.discover.filters.failed };
  }
  return {};
}
