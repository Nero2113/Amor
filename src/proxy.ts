import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { resolveHostRoute } from "@/lib/routing/host";

/**
 * Runs before every request. Sends the website host to src/app/(site) and the
 * app host to the internal src/app/app segment. See src/lib/routing/host.ts.
 */
export function proxy(request: NextRequest) {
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
      const url = request.nextUrl.clone();
      url.pathname = route.pathname;
      return NextResponse.rewrite(url);
    }
    case "redirect":
      // 307 (temporary): a permanent 308 is cached by browsers forever, so a config
      // mistake could never be undone for people who already followed it.
      return NextResponse.redirect(route.url, 307);
    default:
      return NextResponse.next();
  }
}
