import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import app from "@/content/app.json";

const html = readFileSync(path.resolve(__dirname, "../../../public/offline.html"), "utf8");
const sw = readFileSync(path.resolve(__dirname, "../../../public/sw.js"), "utf8");

describe("offline page (public/offline.html)", () => {
  it("uses the same words as the app content file", () => {
    expect(html).toContain(app.offline.title.replace("'", "&#39;"));
    expect(html).toContain(app.offline.body);
    expect(html).toContain(app.offline.retry);
  });

  it("is self-contained: no external stylesheets, scripts, images or fonts", () => {
    expect(html).not.toMatch(/<link[^>]+rel=["']?stylesheet/i);
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<img[^>]+src=/i);
    expect(html).not.toMatch(/url\(\s*["']?(https?:|\/)/i);
  });

  it("is what the service worker precaches and serves when offline", () => {
    expect(sw).toContain('"/offline.html"');
    expect(sw).toMatch(/caches\.match\("\/offline\.html"/);
  });
});
