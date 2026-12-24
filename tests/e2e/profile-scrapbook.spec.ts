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
    await expect(book.getByRole("img", { name: /Temi, photo \d/ })).toHaveCount(2);
    await expect(book.locator("video")).toHaveCount(1); // the third frame is a clip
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
    await book.scrollIntoViewIfNeeded();
    // Let the drop-in / stick-on animations finish (the reels spin forever, so skip those).
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      ),
    );
    await book.screenshot({ path: `screenshots/scrapbook-${testInfo.project.name}.png` });
  });

  test("any uploaded photo fills its polaroid without stretching, wide or tall", async ({
    page,
  }) => {
    await page.goto(`${APP}/design`);
    const book = page.getByTestId("scrapbook").first();
    const imgs = book.locator("img");
    await expect(imgs).toHaveCount(2);
    for (const img of await imgs.all()) {
      await expect(img).toHaveJSProperty("complete", true);
      const m = await img.evaluate((el: HTMLImageElement) => {
        const frame = el.parentElement!.getBoundingClientRect();
        const s = getComputedStyle(el);
        return {
          fit: s.objectFit,
          natural: el.naturalWidth / el.naturalHeight,
          w: el.offsetWidth,
          h: el.offsetHeight,
          frameW: el.parentElement!.clientWidth,
          frameH: el.parentElement!.clientHeight,
          loaded: el.naturalWidth > 0 && frame.width > 0,
        };
      });
      expect(m.loaded).toBe(true);
      expect(m.fit, "cropped to fill, never squashed").toBe("cover");
      // The photo's own shape differs from the frame's, yet it fills the frame edge to edge.
      expect(Math.abs(m.natural - m.w / m.h)).toBeGreaterThan(0.2);
      expect(m.frameW - m.w).toBeLessThanOrEqual(14); // only the white polaroid border
      expect(m.frameH - m.h).toBeLessThanOrEqual(26);
    }
  });

  test("the scrapbook comes alive: polaroids drop in, notes stick on, cassette reels turn", async ({
    page,
  }) => {
    await page.goto(`${APP}/design`);
    const book = page.getByTestId("scrapbook").first();
    const anim = (sel: string) =>
      book.getByTestId(sel).evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
    expect(await anim("polaroid")).toEqual(["drop-in", "drop-in", "drop-in"]);
    expect(await anim("sticky-note")).toEqual(["stick-on", "stick-on"]);
    const reel = await book
      .getByTestId("cassette")
      .locator("[data-reel]")
      .first()
      .evaluate((e) => getComputedStyle(e).animationName);
    expect(reel).toBe("reel-spin");
    // Staggered: each polaroid lands a moment after the last.
    const delays = await book
      .getByTestId("polaroid")
      .evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).animationDelay)));
    const [d0 = 0, d1 = 0, d2 = 0] = delays;
    expect(d1).toBeGreaterThan(d0);
    expect(d2).toBeGreaterThan(d1);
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
    // Sign out lives in Settings now; the Profile tab links there.
    await expect(
      page.getByTestId("scrapbook").getByRole("link", { name: app.settings.open }),
    ).toHaveAttribute("href", "/settings");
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

  test("a preview of a filled-in Profile tab (sample data, hidden on the live site)", async ({
    page,
  }) => {
    await page.goto(`${APP}/profile/sample`);
    await expect(page.getByRole("heading", { level: 1, name: app.profile.title })).toBeVisible();
    const book = page.getByTestId("scrapbook");
    await expect(book.getByRole("heading", { name: "Temi, 27" })).toBeVisible();
    await expect(book.locator("img")).toHaveCount(2);
    // What she loves and can't stand, as stickers.
    const loves = book.getByRole("list", { name: app.profile.loves });
    await expect(loves.getByRole("listitem")).toHaveText([
      "🍛 Jollof",
      "🎉 Owambe",
      "🏖️ Beach days",
    ]);
    await expect(
      book.getByRole("list", { name: app.profile.hates }).getByRole("listitem"),
    ).toHaveText(["🚦 Traffic"]);
    const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
    await expect(nav.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
