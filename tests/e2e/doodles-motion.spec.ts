import { expect, test, type Locator, type Page } from "@playwright/test";

const SITE = "http://localhost:3000";
const APP = "http://app.localhost:3000";

// The wallpaper is a drifting layer behind the content (the element's ::before).
const bg = (l: Locator) => l.evaluate((el) => getComputedStyle(el, "::before").backgroundImage);
const anim = (l: Locator, pseudo?: "::before") =>
  l.evaluate((el, p) => {
    const s = getComputedStyle(el, p ?? null);
    return {
      name: s.animationName,
      duration: parseFloat(s.animationDuration),
      count: s.animationIterationCount,
    };
  }, pseudo);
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

test.describe("wallpaper that never stops drifting", () => {
  test("light and dark doodles drift continuously, on the website and in the app", async ({
    page,
  }) => {
    const checks: [string, string][] = [
      [`${SITE}/`, '[data-testid="home-hero"]'],
      [`${SITE}/safety`, '[data-testid="page-hero"]'],
      [`${APP}/discover`, "main"],
    ];
    for (const [url, sel] of checks) {
      await page.goto(url);
      const layer = page.locator(sel).first();
      const a = await anim(layer, "::before");
      expect(a.name, url).toBe("doodle-drift");
      expect(a.count, `${url}: loops forever`).toBe("infinite");
      expect(a.duration, `${url}: slow enough to be calm`).toBeGreaterThanOrEqual(20);
      expect(a.duration, `${url}: fast enough to notice`).toBeLessThanOrEqual(90);
      // It really moves: the layer is somewhere else a moment later.
      const at = () => layer.evaluate((el) => getComputedStyle(el, "::before").transform);
      const t0 = await at();
      await page.waitForTimeout(700);
      expect(await at(), `${url}: moved`).not.toBe(t0);
    }
  });
});

test.describe("smooth page changes", () => {
  test("moving between app tabs uses a view transition (a smooth crossfade)", async ({ page }) => {
    await page.goto(`${APP}/discover`);
    await page.evaluate(() => {
      const w = window as unknown as { vt: number };
      w.vt = 0;
      const original = document.startViewTransition?.bind(document);
      if (original)
        document.startViewTransition = ((arg: Parameters<typeof original>[0]) => {
          w.vt++;
          return original(arg);
        }) as typeof document.startViewTransition;
    });
    await page
      .getByRole("navigation", { name: "Main" })
      .filter({ visible: true })
      .getByRole("link", { name: "Likes" })
      .click();
    await expect(page).toHaveURL(`${APP}/likes`);
    expect(await page.evaluate(() => (window as unknown as { vt: number }).vt)).toBeGreaterThan(0);
    // The transition is a wave of Amor doodles washing over the screen (owner's request):
    // a wavy wash plus individual doodles, each on its own layer so each one tumbles.
    const wave = page.locator("[data-doodle-wave]");
    await expect(wave).toHaveCount(1);
    const parts = await wave.evaluate((el) =>
      [el, ...el.querySelectorAll("[data-wave-doodle]")].map((n) => {
        const r = n.getBoundingClientRect();
        return { name: getComputedStyle(n).viewTransitionName, offscreen: r.right <= 0 };
      }),
    );
    const doodles = parts.slice(1);
    expect(doodles.length, "a swarm of doodles").toBeGreaterThanOrEqual(18);
    expect(new Set(parts.map((p) => p.name)).size, "each on its own layer").toBe(parts.length);
    expect(
      parts.every((p) => p.offscreen),
      "waiting off-screen between page changes",
    ).toBe(true);
    const keyframes = await page.evaluate(() =>
      [...document.styleSheets].flatMap((sheet) => {
        try {
          return [...sheet.cssRules]
            .filter((r) => r instanceof CSSKeyframesRule)
            .map((r) => (r as CSSKeyframesRule).name);
        } catch {
          return [];
        }
      }),
    );
    expect(keyframes).toEqual(
      expect.arrayContaining(["wave-wash", "wave-tumble-a", "wave-reveal"]),
    );
  });

  test("website pages change with a view transition too", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "desktop header links");
    await page.goto(`${SITE}/`);
    await page.evaluate(() => {
      const w = window as unknown as { vt: number };
      w.vt = 0;
      const original = document.startViewTransition?.bind(document);
      if (original)
        document.startViewTransition = ((arg: Parameters<typeof original>[0]) => {
          w.vt++;
          return original(arg);
        }) as typeof document.startViewTransition;
    });
    await page.getByRole("link", { name: "Safety", exact: true }).first().click();
    await expect(page).toHaveURL(`${SITE}/safety`);
    expect(await page.evaluate(() => (window as unknown as { vt: number }).vt)).toBeGreaterThan(0);
  });
});

test.describe("motion", () => {
  test("the home hero animates: headline rises, card floats, hearts drift, button shines", async ({
    page,
  }) => {
    await page.goto(`${SITE}/`);
    const hero = page.getByTestId("home-hero");
    expect((await anim(hero, "::before")).name).toBe("doodle-drift");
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
    await page.goto(`${APP}/chats`);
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
    expect((await anim(page.getByTestId("home-hero"), "::before")).duration).toBeLessThanOrEqual(
      0.001,
    );
    for (const l of [
      page.getByTestId("home-hero").locator("h1 > span").first(),
      page.getByTestId("floating-card"),
    ]) {
      expect((await anim(l)).duration, "animation duration").toBeLessThanOrEqual(0.001);
    }
    await expect(page.getByTestId("floating-heart").first()).toBeHidden();
    await page.goto(`${APP}/likes`);
    expect((await anim(page.getByTestId("sunset-sun"))).duration).toBeLessThanOrEqual(0.001);
  });
});
