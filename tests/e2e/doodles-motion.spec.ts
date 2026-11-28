import { expect, test, type Locator, type Page } from "@playwright/test";

const SITE = "http://localhost:3000";
const APP = "http://app.localhost:3000";

const bg = (l: Locator) => l.evaluate((el) => getComputedStyle(el).backgroundImage);
const anim = (l: Locator) =>
  l.evaluate((el) => {
    const s = getComputedStyle(el);
    return { name: s.animationName, duration: parseFloat(s.animationDuration) };
  });
const reduce = (page: Page) => page.emulateMedia({ reducedMotion: "reduce" });

test.describe("doodle backgrounds", () => {
  test("the website hero, page headers and closing bands use the doodle pattern", async ({
    page,
  }) => {
    await page.goto(`${SITE}/`);
    expect(await bg(page.getByTestId("home-hero"))).toContain("doodles-dark");
    expect(await bg(page.getByTestId("cta-band"))).toContain("doodles-dark");
    await page.goto(`${SITE}/safety`);
    expect(await bg(page.getByTestId("page-hero"))).toContain("doodles-light");
  });

  test("the doodle images actually load on both hosts", async ({ page }) => {
    for (const host of [SITE, APP]) {
      await page.goto(`${host}/`);
      const statuses = await page.evaluate(async () =>
        Promise.all(
          ["/patterns/doodles-light.svg", "/patterns/doodles-dark.svg"].map(async (u) => {
            const r = await fetch(u);
            return `${r.status} ${r.headers.get("content-type")}`;
          }),
        ),
      );
      for (const s of statuses) expect(s, host).toMatch(/^200 image\/svg\+xml/);
    }
  });

  test("app screens use the doodle pattern", async ({ page }) => {
    await page.goto(`${APP}/discover`);
    expect(await bg(page.locator("main"))).toContain("doodles-light");
  });

  test.describe("signed out", () => {
    test.use({ storageState: { cookies: [], origins: [] } });

    test("the welcome and sign-in screens use the doodle pattern", async ({ page }) => {
      await page.goto(`${APP}/`);
      expect(await bg(page.locator("main"))).toContain("doodles-dark");
      await page.goto(`${APP}/sign-in`);
      expect(await bg(page.locator("main"))).toContain("doodles-");
    });
  });
});

test.describe("motion", () => {
  test("the home hero animates: headline rises, card floats, hearts drift, button shines", async ({
    page,
  }) => {
    await page.goto(`${SITE}/`);
    const hero = page.getByTestId("home-hero");
    expect((await anim(hero)).name).toBe("doodle-drift");
    expect((await anim(hero.locator("h1 > span").first())).name).toBe("rise");
    expect((await anim(page.getByTestId("floating-card"))).name).toBe("float");
    await expect(page.getByTestId("floating-heart")).toHaveCount(4);
    expect((await anim(page.getByTestId("floating-heart").first())).name).toBe("heart-up");
    const shine = await page
      .getByTestId("hero-cta")
      .evaluate((el) => getComputedStyle(el, "::after").animationName);
    expect(shine).toBe("shine");
  });

  test("cards stay visible and slide up when they come into view", async ({ page }) => {
    await page.goto(`${SITE}/`);
    const card = page.getByTestId("reveal").last();
    expect(await card.evaluate((el) => getComputedStyle(el).opacity)).toBe("1"); // visible at rest
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveClass(/in-view/);
    expect((await anim(card)).name).toBe("rise");
  });

  test("the app sunset rises and the current tab bounces", async ({ page }) => {
    await page.goto(`${APP}/discover`);
    expect((await anim(page.getByTestId("sunset-sun"))).name).toBe("sunrise");
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "Likes" })
      .click();
    await expect(page).toHaveURL(`${APP}/likes`);
    const icon = page
      .getByRole("navigation", { name: "Main" })
      .locator('[aria-current="page"] svg');
    expect((await anim(icon)).name).toBe("tab-bounce");
  });

  test("everything is still for people who prefer reduced motion", async ({ page }) => {
    await reduce(page);
    await page.goto(`${SITE}/`);
    for (const l of [
      page.getByTestId("home-hero"),
      page.getByTestId("home-hero").locator("h1 > span").first(),
      page.getByTestId("floating-card"),
    ]) {
      expect((await anim(l)).duration, "animation duration").toBeLessThanOrEqual(0.001);
    }
    await expect(page.getByTestId("floating-heart").first()).toBeHidden();
    await page.goto(`${APP}/discover`);
    expect((await anim(page.getByTestId("sunset-sun"))).duration).toBeLessThanOrEqual(0.001);
  });
});
