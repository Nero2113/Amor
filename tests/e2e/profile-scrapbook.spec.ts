import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";

test.describe("Your profile: scrapbook", () => {
  test("a filled-in scrapbook shows taped polaroids, sticky-note prompts, a cassette and my type", async ({
    page,
  }, testInfo) => {
    await page.goto(`${APP}/design`);
    const book = page.getByTestId("scrapbook").first();
    await expect(book.getByRole("heading", { name: "Temi, 27" })).toBeVisible();
    await expect(book.getByRole("img", { name: /Temi, photo \d/ })).toHaveCount(3);
    await expect(book.getByTestId("polaroid")).toHaveCount(3);
    await expect(book.getByTestId("sticky-note")).toHaveCount(2);
    await expect(book.getByText("Party jollof. No contest.")).toBeVisible();
    await expect(book.getByTestId("cassette")).toContainText(`${app.profile.voice} · 0:24`);
    await expect(book.getByText(app.profile.myType)).toBeVisible();
    await expect(book.getByText("Not verified yet")).toBeVisible();
    // Polaroids and notes sit at playful angles.
    const tilt = await book
      .getByTestId("polaroid")
      .first()
      .evaluate((el) => getComputedStyle(el).rotate);
    expect(tilt).not.toBe("none");
    await page.evaluate(() => document.fonts.ready);
    await book.screenshot({ path: `screenshots/scrapbook-${testInfo.project.name}.png` });
  });

  test("my own Profile tab shows an unfinished scrapbook that invites me to fill it in", async ({
    page,
  }, testInfo) => {
    await page.goto(`${APP}/profile`);
    const book = page.getByTestId("scrapbook");
    await expect(page.getByRole("heading", { level: 1, name: app.profile.title })).toBeVisible();
    await expect(book.getByText(app.profile.addPhotos)).toBeVisible();
    await expect(book.getByText(app.profile.addPrompt)).toBeVisible();
    await expect(book.getByText(app.profile.addVoice)).toBeVisible();
    await expect(page.getByText(app.profile.emptyNote)).toBeVisible();
    await expect(page.getByRole("button", { name: app.settings.signOut })).toBeVisible();
    const r = await new AxeBuilder({ page }).analyze();
    expect(
      r.violations
        .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
        .map((v) => `${v.id}: ${v.nodes.length}`),
    ).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `screenshots/app-profile-${testInfo.project.name}.png` });
  });
});
