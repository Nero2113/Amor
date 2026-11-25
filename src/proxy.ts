import { NextResponse, type NextRequest } from "next/server";
import { resolveHostRoute } from "@/lib/routing/host";

/**
 * Runs before every request. Sends the website host to src/app/(site) and the
 * app host to the internal src/app/app segment. See src/lib/routing/host.ts.
 */
export function proxy(request: NextRequest) {
  const route = resolveHostRoute({
    host: request.headers.get("host") ?? "",
    pathname: request.nextUrl.pathname,
    siteHost: process.env.SITE_HOST ?? "localhost:3000",
    appHost: process.env.APP_HOST ?? "app.localhost:3000",
    protocol: request.nextUrl.protocol === "https:" ? "https" : "http",
  });

  switch (route.kind) {
    case "rewrite": {
      const url = request.nextUrl.clone();
      url.pathname = route.pathname;
      return NextResponse.rewrite(url);
    }
    case "redirect":
      return NextResponse.redirect(route.url, 308);
    default:
      return NextResponse.next();
  }
}
