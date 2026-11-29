import { describe, expect, it } from "vitest";
import { resolveHostRoute } from "@/lib/routing/host";

const base = {
  siteHost: "localhost:3000",
  appHost: "app.localhost:3000",
  protocol: "http" as const,
};
const app = (pathname: string) =>
  resolveHostRoute({ ...base, host: "app.localhost:3000", pathname });
const site = (pathname: string) => resolveHostRoute({ ...base, host: "localhost:3000", pathname });

describe("resolveHostRoute", () => {
  it("rewrites the app host root to the internal /app segment", () => {
    expect(app("/")).toEqual({ kind: "rewrite", pathname: "/app" });
  });

  it("rewrites app host pages under /app", () => {
    expect(app("/discover")).toEqual({ kind: "rewrite", pathname: "/app/discover" });
  });

  it("rewrites the app manifest so only the app host has one", () => {
    expect(app("/manifest.webmanifest")).toEqual({
      kind: "rewrite",
      pathname: "/app/manifest.webmanifest",
    });
  });

  it.each([
    "/_next/static/x.js",
    "/sw.js",
    "/icons/192.png",
    "/favicon.ico",
    "/icon.png?abc123",
    "/offline.html",
    "/patterns/doodles-light.svg",
    "/samples/lagoon-wide.jpg",
  ])("lets shared asset %s pass through on the app host", (path) => {
    expect(app(path)).toEqual({ kind: "site" });
  });

  it("serves website pages on the site host as-is", () => {
    expect(site("/pricing")).toEqual({ kind: "site" });
  });

  it("redirects internal app paths on the site host to the app host", () => {
    expect(site("/app/discover")).toEqual({
      kind: "redirect",
      url: "http://app.localhost:3000/discover",
    });
  });

  it("keeps the query string when redirecting to the app host", () => {
    expect(
      resolveHostRoute({
        ...base,
        host: "localhost:3000",
        pathname: "/app/discover",
        search: "?ref=ig&code=abc",
      }),
    ).toEqual({ kind: "redirect", url: "http://app.localhost:3000/discover?ref=ig&code=abc" });
  });

  it("redirects bare /app on the site host to the app host root", () => {
    expect(site("/app")).toEqual({ kind: "redirect", url: "http://app.localhost:3000/" });
  });

  it("does not treat paths that merely start with 'app' as app paths", () => {
    expect(site("/apple")).toEqual({ kind: "site" });
  });

  it("serves the website on unknown hosts such as preview URLs", () => {
    expect(resolveHostRoute({ ...base, host: "amor-git-x.vercel.app", pathname: "/faq" })).toEqual({
      kind: "site",
    });
  });

  it("matches hosts case-insensitively", () => {
    expect(resolveHostRoute({ ...base, host: "APP.localhost:3000", pathname: "/" })).toEqual({
      kind: "rewrite",
      pathname: "/app",
    });
  });

  it("keeps the internal segment private: /app/x on the app host is not a real page", () => {
    expect(app("/app/discover")).toEqual({ kind: "rewrite", pathname: "/app/app/discover" });
  });
});

import { toPublicAppPath } from "@/lib/routing/host";

describe("toPublicAppPath", () => {
  it("strips the internal /app segment that the proxy rewrites into", () => {
    expect(toPublicAppPath("/app/discover")).toBe("/discover");
    expect(toPublicAppPath("/app")).toBe("/");
  });
  it("leaves public paths unchanged", () => {
    expect(toPublicAppPath("/discover")).toBe("/discover");
    expect(toPublicAppPath("/apple")).toBe("/apple");
  });
});
