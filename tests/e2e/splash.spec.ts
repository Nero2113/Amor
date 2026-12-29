import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

test.use({ storageState: { cookies: [], origins: [] } });

test("opening the app shows the Amor title, which fades by itself and never blocks a tap", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/`);
  const splash = page.getByTestId("app-splash");
  await expect(splash).toBeVisible();
  await expect(splash.locator('[data-testid="logo-pin"]:visible')).toHaveCount(1);
  await page.screenshot({ path: `screenshots/splash-${testInfo.project.name}.png` });
  // Taps go straight through to the page underneath, even while it shows.
  await page.getByRole("link", { name: app.welcome.start }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(splash).toBeHidden({ timeout: 3000 });
});

test("it shows once per visit: not again after a reload", async ({ page }) => {
  await page.goto(`${APP}/`);
  await expect(page.getByTestId("app-splash")).toBeHidden({ timeout: 3000 });
  await page.reload();
  // Hidden straight away (it would otherwise show for about a second).
  await expect(page.getByTestId("app-splash")).toBeHidden({ timeout: 300 });
});

test("the welcome screen has no accessibility issues with the splash in place", async ({
  page,
}) => {
  await page.goto(`${APP}/`);
  await new AxeBuilder({ page })
    .analyze()
    .then((r) => expect(r.violations.map((v) => v.id)).toEqual([]));
});

test("the website doesn't show it", async ({ page }) => {
  await page.goto("http://localhost:3000/");
  await expect(page.getByTestId("app-splash")).toHaveCount(0);
});

const seed = (kv: Record<string, string>) => {
  for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v);
};
const bg = (page: import("@playwright/test").Page) =>
  page.getByTestId("app-splash").evaluate((el) => getComputedStyle(el).backgroundColor);

test("it follows light and dark mode", async ({ browser }) => {
  const light = await (await browser.newContext()).newPage();
  await light.goto(`${APP}/`);
  const lightBg = await bg(light);
  const lightPage = await light.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(lightBg).toBe(lightPage);

  const darkCtx = await browser.newContext();
  await darkCtx.addInitScript(seed, { "amor-theme": "dark" });
  const dark = await darkCtx.newPage();
  await dark.goto(`${APP}/`);
  const darkBg = await bg(dark);
  expect(darkBg).toBe(await dark.evaluate(() => getComputedStyle(document.body).backgroundColor));
  expect(darkBg).not.toBe(lightBg);
});

test("Plus members see the gold-heart pin; it's forgotten once signed out", async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(seed, { "amor-plus": "1" });
  const page = await ctx.newPage();
  await page.goto(`${APP}/sign-in`);
  const splash = page.getByTestId("app-splash");
  await expect(splash.locator('[data-testid="logo-pin"][data-plus]')).toBeVisible();
  await expect(splash.locator('[data-testid="logo-pin"]:not([data-plus])')).toBeHidden();
  // The sign-in page is for signed-out visitors only: it forgets the device's Plus flag.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("amor-plus"))).not.toBe("1");

  const plain = await (await browser.newContext()).newPage();
  await plain.goto(`${APP}/`);
  await expect(
    plain.getByTestId("app-splash").locator('[data-testid="logo-pin"][data-plus]'),
  ).toBeHidden();
});
