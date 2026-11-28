import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const SITE = "http://localhost:3000";

test.describe("installable app (PWA)", () => {
  test("the app host serves a valid web app manifest with icons", async ({ page }) => {
    // Fetch from inside the browser: Chromium resolves *.localhost, Node's resolver doesn't.
    await page.goto(`${APP}/discover`);
    const res = await page.evaluate(async () => {
      const r = await fetch("/manifest.webmanifest");
      return { status: r.status, type: r.headers.get("content-type"), body: await r.json() };
    });
    expect(res.status).toBe(200);
    expect(res.type).toContain("manifest+json");
    const m = res.body;
    expect(m).toMatchObject({
      name: "Amor",
      short_name: "Amor",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#FFEDE4",
      theme_color: "#6B1D2F",
    });
    const sizes = m.icons.map(
      (i: { sizes: string; purpose?: string }) =>
        `${i.sizes}${i.purpose === "maskable" ? " maskable" : ""}`,
    );
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512", "512x512 maskable"]));
    for (const icon of m.icons as { src: string }[]) {
      const img = await page.evaluate(async (src) => {
        const r = await fetch(src);
        return { status: r.status, type: r.headers.get("content-type") };
      }, icon.src);
      expect(img.status, icon.src).toBe(200);
      expect(img.type).toBe("image/png");
    }
  });

  test("the app links its manifest; the website does not", async ({ page }) => {
    await page.goto(`${APP}/discover`);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    await page.goto(`${SITE}/`);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
  });

  test("the app registers a service worker; the website does not", async ({ page }) => {
    await page.goto(`${APP}/discover`);
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toBe(`${APP}/`);
    await page.goto(`${SITE}/`);
    const siteRegs = await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    );
    expect(siteRegs).toBe(0);
  });

  test("going offline shows a working, styled Amor offline page", async ({ page, context }) => {
    await page.goto(`${APP}/discover`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((r) =>
          navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }),
        );
      }
    });
    // Simulate real life: weeks later, after deploys, the browser's HTTP cache no longer
    // holds this build's CSS/JS. Only what the service worker cached can be used.
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.clearBrowserCache");
    await context.setOffline(true);
    await page.goto(`${APP}/chats`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(app.offline.title);
    await expect(page.getByText(app.offline.body)).toBeVisible();
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg, "offline page is styled without the network").toBe("rgb(255, 237, 228)");
    const wallpaper = await page.evaluate(() => getComputedStyle(document.body).backgroundImage);
    expect(wallpaper, "doodle wallpaper shows offline").toContain("data:image/svg+xml");
    const retry = page.getByRole("button", { name: app.offline.retry });
    await expect(retry).toBeVisible();
    // "Try again" must work without any JavaScript bundle: it reloads the page.
    const reloaded = page.waitForEvent("framenavigated");
    await retry.click();
    await reloaded;
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(app.offline.title);
    await context.setOffline(false);
  });
});
