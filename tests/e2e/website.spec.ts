import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import site from "../../src/content/site.json";

const SITE = "http://localhost:3000";
const APP_URL = "http://app.localhost:3000/";
const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ");

const PAGES = [
  { path: "/", slug: "home", h1: oneLine(site.home.title) },
  ...Object.entries(site.pages).map(([slug, p]) => ({ path: `/${slug}`, slug, h1: p.title })),
];
const isMobile = (name: string) => name.startsWith("mobile");

async function openMenuIfMobile(page: Page, project: string) {
  if (!isMobile(project)) return;
  const menu = page.getByRole("button", { name: "Menu" });
  if ((await menu.getAttribute("aria-expanded")) !== "true") await menu.click();
}

test.describe("website", () => {
  for (const p of PAGES) {
    test(`${p.path} renders correctly`, async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(`${SITE}${p.path}`);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.h1);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, "horizontal overflow (px)").toBeLessThanOrEqual(0);
      // Let one-off entrance animations finish (cards fade while sliding in); loops never "finish".
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished),
        ),
      );
      const axe = await new AxeBuilder({ page }).analyze();
      const serious = axe.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact ?? ""),
      );
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
      expect(errors).toEqual([]);
      await page.screenshot({
        path: `screenshots/site-${p.slug}-${testInfo.project.name}.png`,
        fullPage: true,
      });
    });
  }

  test("header links reach every page", async ({ page }, testInfo) => {
    await page.goto(SITE);
    for (const link of site.nav) {
      await openMenuIfMobile(page, testInfo.project.name);
      await page
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: link.label, exact: true })
        .click();
      await expect(page).toHaveURL(`${SITE}${link.path}`);
      const expected = site.pages[link.path.slice(1) as keyof typeof site.pages].title;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(expected);
    }
  });

  test("footer links all resolve", async ({ page, request }) => {
    await page.goto(SITE);
    const footer = page.getByRole("contentinfo");
    for (const link of site.footer) {
      const a = footer.getByRole("link", { name: link.label, exact: true });
      await expect(a).toHaveAttribute("href", link.path);
      expect((await request.get(`${SITE}${link.path}`)).status()).toBe(200);
    }
  });

  test("every 'Join Amor free' goes to the app", async ({ page }, testInfo) => {
    for (const p of PAGES) {
      await page.goto(`${SITE}${p.path}`);
      await openMenuIfMobile(page, testInfo.project.name); // on phones the header CTA lives in the menu
      const ctas = page.getByRole("link", { name: site.cta });
      const n = await ctas.count();
      expect(n, `${p.path} has a "${site.cta}" link`).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        if (!(await ctas.nth(i).isVisible())) continue;
        await expect(ctas.nth(i)).toHaveAttribute("href", APP_URL);
      }
    }
  });

  test("links and buttons are at least 44×44px", async ({ page }, testInfo) => {
    for (const p of PAGES) {
      await page.goto(`${SITE}${p.path}`);
      await openMenuIfMobile(page, testInfo.project.name);
      const targets = page.locator("header a, header button, footer a, main a, main summary");
      expect(await targets.count(), `${p.path} has links`).toBeGreaterThan(5);
      for (let i = 0; i < (await targets.count()); i++) {
        const t = targets.nth(i);
        if (!(await t.isVisible())) continue;
        const box = (await t.boundingBox())!;
        const label = (await t.textContent())?.trim();
        expect(box.height, `${p.path} "${label}" height`).toBeGreaterThanOrEqual(44);
        expect(box.width, `${p.path} "${label}" width`).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("mobile menu works with the keyboard", async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo.project.name), "menu button only exists below 1024px");
    await page.goto(SITE);
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "Safety", exact: true })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
    await expect(nav.getByRole("link", { name: "Safety", exact: true })).toBeHidden();
  });

  test("phone header shows only the logo and the Menu button", async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo.project.name), "phone layout only");
    await page.goto(SITE);
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: site.cta })).toBeHidden();
    await expect(header.getByRole("button", { name: "Menu" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Amor home" })).toBeVisible();
  });

  test("FAQ answers open and close", async ({ page }) => {
    await page.goto(`${SITE}/faq`);
    const second = site.pages.faq.items[1]!;
    const answer = page.getByText(second.a);
    await expect(answer).toBeHidden();
    await page.getByText(second.q).click();
    await expect(answer).toBeVisible();
    await page.getByText(second.q).click();
    await expect(answer).toBeHidden();
  });

  test("legal pages carry the draft banner", async ({ page }) => {
    for (const slug of ["privacy", "terms"] as const) {
      await page.goto(`${SITE}/${slug}`);
      await expect(page.getByText(site.pages[slug].draft)).toBeVisible();
    }
  });
});
