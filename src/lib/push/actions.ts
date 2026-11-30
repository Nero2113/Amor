"use server";

import { createServerClient } from "@/lib/supabase/server";
import { isPushEndpoint } from "./endpoint";

type Json = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

/** Save this device for push (the browser's subscription). */
export async function savePushSubscription(sub: Json): Promise<{ ok: boolean }> {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  const { endpoint, keys } = sub ?? {};
  if (!uid || !endpoint || !isPushEndpoint(endpoint) || !keys?.p256dh || !keys.auth)
    return { ok: false };
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  const { error } = await supabase
    .from("push_subscriptions")
    .insert({ user_id: uid, endpoint, p256dh: keys.p256dh, auth: keys.auth });
  if (error) console.error(`push: subscription not saved (${error.code})`);
  return { ok: !error };
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const supabase = await createServerClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
}

/** "I have this chat open" (null: none), so its messages don't also buzz the phone. */
export async function viewingChat(matchId: string | null): Promise<void> {
  const supabase = await createServerClient();
  await supabase.rpc("viewing_chat", { p_match: matchId });
}
