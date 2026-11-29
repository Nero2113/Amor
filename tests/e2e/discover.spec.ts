import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";

test.describe("Discover (before the deck arrives in Phase 3)", () => {
  test("is a lively scrapbook preview of the swipe deck, not an empty page", async ({
    page,
  }, testInfo) => {
    await page.goto(`${APP}/discover`);
    await expect(page.getByRole("heading", { level: 1, name: "Discover" })).toBeVisible();
    const deck = page.getByRole("img", { name: app.discover.deckLabel });
    await expect(deck.getByTestId("deck-card")).toHaveCount(3);
    await expect(deck.getByText(app.discover.topPick)).toBeVisible();
    await expect(page.getByTestId("sticky-note")).toContainText(app.discover.note);
    await expect(page.getByText(app.discover.like)).toBeVisible();
    await expect(page.getByText(app.discover.pass)).toBeVisible();
    // The top card keeps demonstrating a swipe.
    const top = deck.getByTestId("deck-card").last();
    expect(await top.evaluate((e) => getComputedStyle(e).animationName)).toBe("deck-swipe");
    expect(await top.evaluate((e) => getComputedStyle(e).animationIterationCount)).toBe("infinite");
    const r = await new AxeBuilder({ page }).analyze();
    expect(
      r.violations
        .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
        .map((v) => `${v.id}: ${v.nodes.length}`),
    ).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "the swipe never makes the page scroll sideways").toBeLessThanOrEqual(0);
    await page.waitForTimeout(2600); // mid-swipe, so the screenshot shows the motion
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `screenshots/app-discover-${testInfo.project.name}.png` });
  });

  test("the demo swipe stays still for people who prefer reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${APP}/discover`);
    const top = page.getByTestId("deck-card").last();
    expect(
      parseFloat(await top.evaluate((e) => getComputedStyle(e).animationDuration)),
    ).toBeLessThanOrEqual(0.001);
  });
});
