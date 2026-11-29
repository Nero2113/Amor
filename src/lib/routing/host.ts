/**
 * Decides how a request is served, based on which hostname it arrived on.
 *
 * - Website host (amor.example): pages in src/app/(site) are served as-is.
 * - App host (app.amor.example): requests are rewritten into the internal
 *   /app segment (src/app/app), so the URL the user sees stays clean.
 * - Unknown hosts (e.g. preview deployments) are treated as the website.
 */
export type HostRoute =
  { kind: "site" } | { kind: "rewrite"; pathname: string } | { kind: "redirect"; url: string };

export interface HostRouteInput {
  host: string;
  pathname: string;
  siteHost: string;
  appHost: string;
  protocol: "http" | "https";
  /** The query string including "?", e.g. "?ref=ig". Kept on redirects (tracking, auth callbacks). */
  search?: string;
}

/** Files shared by both hosts (framework assets, service worker, icons). */
const SHARED_PREFIXES = [
  "/_next/",
  "/sw.js",
  "/icons/",
  "/icon.png",
  "/favicon",
  "/fonts/",
  "/offline.html",
  "/patterns/",
  "/samples/",
];

const APP_SEGMENT = "/app";

function isInternalAppPath(pathname: string): boolean {
  return pathname === APP_SEGMENT || pathname.startsWith(`${APP_SEGMENT}/`);
}

export function resolveHostRoute(input: HostRouteInput): HostRoute {
  const host = input.host.toLowerCase();
  const appHost = input.appHost.toLowerCase();
  const { pathname } = input;

  if (SHARED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return { kind: "site" };
  }

  if (host === appHost) {
    return {
      kind: "rewrite",
      pathname: pathname === "/" ? APP_SEGMENT : `${APP_SEGMENT}${pathname}`,
    };
  }

  if (isInternalAppPath(pathname)) {
    const rest = pathname.slice(APP_SEGMENT.length) || "/";
    return {
      kind: "redirect",
      url: `${input.protocol}://${input.appHost}${rest}${input.search ?? ""}`,
    };
  }

  return { kind: "site" };
}

/**
 * The path the user sees on the app host, given Next's internal path.
 * The proxy rewrites app.amor.example/discover to /app/discover internally, and
 * usePathname() reports that internal path, so components convert it back.
 */
export function toPublicAppPath(pathname: string): string {
  return isInternalAppPath(pathname) ? pathname.slice(APP_SEGMENT.length) || "/" : pathname;
}
