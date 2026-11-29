import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";

type Cookie = {
  name: string;
  value: string;
  options: Parameters<NextResponse["cookies"]["set"]>[2];
};

/**
 * Reads (and if needed refreshes) the member's Supabase session in the proxy.
 * Refreshed cookies must be written onto whatever response we finally send, so this
 * returns them and `finish()` copies them onto a rewrite or redirect.
 */
export async function readSession(request: NextRequest) {
  const pending: Cookie[] = [];
  const extraHeaders: Record<string, string> = {};
  const supabase = createServerClient(
    getEnv("NEXT_PUBLIC_SUPABASE_URL"),
    getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet, headers) => {
          for (const c of toSet) {
            request.cookies.set(c.name, c.value); // so the page sees the fresh session too
            pending.push(c);
          }
          Object.assign(extraHeaders, headers ?? {});
        },
      },
    },
  );
  // getClaims() checks the token's signature; never trust an unverified cookie.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  // Set by the database when a profile finishes onboarding (members can't edit app_metadata).
  const onboarded =
    (data?.claims?.app_metadata as { onboarded?: unknown } | undefined)?.onboarded === true;

  const finish = (response: NextResponse) => {
    for (const { name, value, options } of pending) response.cookies.set(name, value, options);
    for (const [k, v] of Object.entries(extraHeaders)) response.headers.set(k, v);
    return response;
  };
  return { signedIn, onboarded, finish };
}
