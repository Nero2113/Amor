import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import app from "@/content/app.json";

const html = readFileSync(path.resolve(__dirname, "../../../public/offline.html"), "utf8");
// Compare text the way a browser shows it: line breaks and runs of spaces collapse to one space.
const visibleText = html.replace(/\s+/g, " ");
const sw = readFileSync(path.resolve(__dirname, "../../../public/sw.js"), "utf8");

describe("offline page (public/offline.html)", () => {
  it("uses the same words as the app content file", () => {
    expect(visibleText).toContain(app.offline.title.replace("'", "&#39;"));
    expect(visibleText).toContain(app.offline.body);
    expect(visibleText).toContain(app.offline.retry);
  });

  it("is self-contained: no external stylesheets, scripts, images or fonts", () => {
    expect(html).not.toMatch(/<link[^>]+rel=["']?stylesheet/i);
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<img[^>]+src=/i);
    expect(html).not.toMatch(/url\(\s*["']?(https?:|\/)/i);
  });

  it("carries the same doodle wallpaper as the app, built in so it shows with no connection", () => {
    const light = readFileSync(
      path.resolve(__dirname, "../../../public/patterns/doodles-light.svg"),
    );
    expect(html).toContain(`data:image/svg+xml;base64,${light.toString("base64")}`);
  });

  it("has the rising sun, which stays still for people who prefer reduced motion", () => {
    expect(html).toMatch(/class="sun"/);
    expect(html).toMatch(/@keyframes sunrise/);
    expect(html).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none/);
  });

  it("is what the service worker precaches and serves when offline", () => {
    expect(sw).toContain('"/offline.html"');
    expect(sw).toMatch(/caches\.match\("\/offline\.html"/);
  });
});
