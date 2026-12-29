import "server-only";
import { loadOptional } from "@/lib/events/buy";
import type { createServerClient } from "@/lib/supabase/server";
import {
  PAY_TOKEN,
  toChatPayRequest,
  toMyPayRequest,
  toPayView,
  type ChatPayRequest,
  type MyPayRequest,
  type PayView,
} from "./pay-for-me-core";

type Client = Awaited<ReturnType<typeof createServerClient>>;

/** My open Pay for me requests, or null before Pay for me is in the database (the button isn't shown then). */
export async function loadMyPayRequests(supabase: Client): Promise<MyPayRequest[] | null> {
  return loadOptional(() => supabase.rpc("my_pay_requests"), toMyPayRequest);
}

/** The requests sent in a chat ([] before Pay for me is in the database, or if they can't be loaded). */
export async function loadChatPayRequests(
  supabase: Client,
  matchId: string,
): Promise<ChatPayRequest[]> {
  return (
    (await loadOptional(
      () => supabase.rpc("chat_pay_requests", { p_match: matchId }),
      toChatPayRequest,
    ).catch(() => null)) ?? []
  );
}

/** What the link page shows, or null for a link that doesn't exist. */
export async function loadPayView(supabase: Client, token: string): Promise<PayView | null> {
  if (!PAY_TOKEN.test(token)) return null;
  const rows = await loadOptional(
    () => supabase.rpc("pay_request_view", { p_token: token }),
    toPayView,
  );
  return rows?.[0] ?? null;
}
