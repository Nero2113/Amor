import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const isMobile = (name: string) => name.startsWith("mobile");

test.describe("app shell", () => {
  test("main navigation sits at the bottom on phones and on the side on desktop", async ({
    page,
  }, testInfo) => {
    await page.goto(`${APP}/discover`);
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible();
    await expect(nav).toHaveCount(1); // only one of bottom nav / sidebar is shown
    const box = (await nav.boundingBox())!;
    const viewport = page.viewportSize()!;
    if (isMobile(testInfo.project.name)) {
      expect(Math.round(box.y + box.height)).toBe(viewport.height);
      expect(Math.round(box.width)).toBe(viewport.width);
      const padBottom = await page
        .locator("main")
        .evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
      expect(padBottom, "content stays clear of the bottom nav").toBeGreaterThanOrEqual(box.height);
    } else {
      expect(box.x).toBe(0);
      expect(Math.round(box.height)).toBeGreaterThanOrEqual(viewport.height - 1);
    }
  });

  test("each tab opens its page and is marked as current", async ({ page }) => {
    await page.goto(`${APP}/discover`);
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const tab of app.tabs) {
      await nav.getByRole("link", { name: tab.label }).click();
      await expect(page).toHaveURL(`${APP}${tab.href}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(tab.label);
      await expect(page.getByText(tab.body)).toBeVisible();
      await expect(nav.getByRole("link", { name: tab.label })).toHaveAttribute(
        "aria-current",
        "page",
      );
      for (const other of app.tabs.filter((t) => t !== tab)) {
        await expect(nav.getByRole("link", { name: other.label })).not.toHaveAttribute(
          "aria-current",
          "page",
        );
      }
    }
  });

  test("tabs are reachable by keyboard and at least 44px", async ({ page }) => {
    await page.goto(`${APP}/likes`);
    const reached = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const href = await page.evaluate(() => document.activeElement?.getAttribute("href"));
      if (href) reached.add(href);
    }
    for (const tab of app.tabs) expect(reached, `Tab reaches ${tab.href}`).toContain(tab.href);
    const links = page.getByRole("navigation", { name: "Main" }).getByRole("link");
    for (let i = 0; i < (await links.count()); i++) {
      const b = (await links.nth(i).boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
    }
  });

  test("welcome screen has no tab bar and links back to the website", async ({ page }) => {
    await page.goto(`${APP}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(app.welcome.title);
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: app.welcome.back })).toHaveAttribute(
      "href",
      "http://localhost:3000/",
    );
  });

  test("screenshots", async ({ page }, testInfo) => {
    for (const path of ["/", "/discover"]) {
      await page.goto(`${APP}${path}`);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
      const slug = path === "/" ? "welcome" : path.slice(1);
      await page.screenshot({ path: `screenshots/app-${slug}-${testInfo.project.name}.png` });
    }
  });
});
