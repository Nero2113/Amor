import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { appAccess } from "@/lib/auth/access";
import { PENDING_COOKIE } from "@/lib/auth/pending";
import { resolveHostRoute, toPublicAppPath } from "@/lib/routing/host";
import { readSession } from "@/lib/supabase/proxy-session";
import { SOURCE_COOKIE, SOURCE_MAX_AGE, sourceFrom } from "@/lib/marketing/source";

/**
 * Runs before every request. Sends the website host to src/app/(site) and the
 * app host to the internal src/app/app segment. See src/lib/routing/host.ts.
 * On the app host it also refreshes the member's session and sends signed-out
 * visitors to sign-in (src/lib/auth/access.ts), except on pages open to all (Pay for me links, /pay/<token>).
 */
export async function proxy(request: NextRequest) {
  return rememberSource(request, await route(request));
}

/** A link tagged `?from=` (or utm): remember the first tag for 90 days, so a sign-up can be
 *  credited to the post that brought them (saved at the consent step). First tag wins. */
function rememberSource(request: NextRequest, response: NextResponse) {
  const source = sourceFrom(request.nextUrl.searchParams);
  if (source && !request.cookies.has(SOURCE_COOKIE)) {
    response.cookies.set(SOURCE_COOKIE, source, {
      maxAge: SOURCE_MAX_AGE,
      path: "/",
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      // Readable by the website's own script, which passes it on to the app's Join links.
      httpOnly: false,
    });
  }
  return response;
}

async function route(request: NextRequest): Promise<NextResponse> {
  const route = resolveHostRoute({
    host: request.headers.get("host") ?? "",
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    siteHost: getEnv("SITE_HOST"),
    appHost: getEnv("APP_HOST"),
    protocol: request.nextUrl.protocol === "https:" ? "https" : "http",
  });

  switch (route.kind) {
    case "rewrite": {
      const session = await readSession(request);
      const access = appAccess({
        path: toPublicAppPath(route.pathname),
        search: request.nextUrl.search,
        signedIn: session.signedIn,
        codeSent: request.cookies.has(PENDING_COOKIE),
        onboarded: session.onboarded,
      });
      if (access !== "allow") {
        return session.finish(NextResponse.redirect(new URL(access.redirect, request.url), 307));
      }
      const url = request.nextUrl.clone();
      url.pathname = route.pathname;
      return session.finish(NextResponse.rewrite(url, { request }));
    }
    case "redirect":
      // 307 (temporary): a permanent 308 is cached by browsers forever, so a config
      // mistake could never be undone for people who already followed it.
      return NextResponse.redirect(route.url, 307);
    default:
      return NextResponse.next();
  }
}
