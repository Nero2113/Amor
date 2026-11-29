import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/next-path";
import { getEnv } from "@/lib/env";
import { createServerClient } from "@/lib/supabase/server";

/**
 * Picks up a fresh login token, for members who finished onboarding after their token was
 * issued (on another device, or if the refresh right after finishing failed). Without it the
 * proxy (which reads the token) and the onboarding pages (which read the database) would send
 * them back and forth. If the fresh token still doesn't say "onboarded", they sign in again,
 * which always gets a token made from the database: no loop either way.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"));
  // Redirect on the app's public address: inside this handler the request URL is the
  // internal one (it can carry the website's host), which would land people on the website.
  const app = getEnv("NEXT_PUBLIC_APP_URL");
  const supabase = await createServerClient();
  await supabase.auth.refreshSession();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { app_metadata?: { onboarded?: boolean } } | undefined;
  if (claims?.app_metadata?.onboarded) return NextResponse.redirect(new URL(next, app));
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL(`/sign-in?next=${encodeURIComponent(next)}`, app));
}
