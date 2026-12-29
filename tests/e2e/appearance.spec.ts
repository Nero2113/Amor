import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const A = app.settings.appearance;

test("Appearance: dark mode in Settings, remembered on this device (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: A.title });
  // A new device matches the phone until the member picks something else.
  await expect(card.getByRole("radio", { name: A.system })).toBeChecked();
  await expect(async () => {
    await card.getByText(A.dark, { exact: true }).click({ timeout: 1000 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark", { timeout: 1000 });
  }).toPass();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(28, 12, 18)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(card.getByRole("radio", { name: A.dark })).toBeChecked();
  await page.screenshot({ path: `screenshots/settings-dark-${testInfo.project.name}.png` });
  await card.getByText(A.light, { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("Match my phone follows the phone's dark setting (preview)", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: A.title });
  await expect(async () => {
    await card.getByText(A.system, { exact: true }).click({ timeout: 1000 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system", { timeout: 1000 });
  }).toPass();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(28, 12, 18)",
  );
  await ctx.close();
});

for (const path of [
  "/discover/sample?matched=Tolu",
  "/chats/sample-chat",
  "/likes/sample",
  "/settings/sample",
  "/profile/sample",
  "/design/notifications",
]) {
  test(`dark mode stays readable: ${path} (preview)`, async ({ page }, testInfo) => {
    await page.addInitScript(() => localStorage.setItem("amor-theme", "dark"));
    await page.goto(`${APP}${path}`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.evaluate(() => document.fonts.ready);
    // Cards stick on with a short animation: check contrast once they've landed.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      ),
    );
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `screenshots/dark${path.replace(/[/?=]/g, "-")}-${testInfo.project.name}.png`,
    });
    const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(r.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
  });
}

for (const path of [
  "/discover/sample",
  "/discover/sample?matched=Tolu",
  "/chats/sample-chat",
  "/likes/sample",
  "/settings/sample",
  "/profile/sample",
  "/dates/sample",
]) {
  for (const theme of ["dark", "light"] as const)
    test(`Lounge (${theme}) stays readable: ${path} (preview)`, async ({ page }, testInfo) => {
      await page.addInitScript((t) => {
        localStorage.setItem("amor-style", "lounge");
        localStorage.setItem("amor-theme", t);
      }, theme);
      await page.goto(`${APP}${path}`);
      await expect(page.locator("html")).toHaveAttribute("data-style", "lounge");
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      await page.waitForTimeout(300);
      await page.screenshot({
        path: `screenshots/lounge-${theme}${path.replace(/[/?=]/g, "-")}-${testInfo.project.name}.png`,
      });
      const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(r.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
    });
}

test("a new device follows the phone's light or dark setting by default", async ({ browser }) => {
  for (const scheme of ["dark", "light"] as const) {
    const ctx = await browser.newContext({ colorScheme: scheme });
    const page = await ctx.newPage();
    await page.goto(`${APP}/`);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    if (scheme === "dark") expect(bg).toBe("rgb(28, 12, 18)");
    else expect(bg).not.toBe("rgb(28, 12, 18)");
    await ctx.close();
  }
});

test("Lounge: a grown-up style with its own light and dark, picked in Settings and remembered (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: A.title });
  const styles = card.getByRole("radiogroup", { name: A.style });
  await expect(styles.getByRole("radio", { name: A.playful })).toBeChecked();
  await expect(async () => {
    await styles.getByText(A.lounge, { exact: true }).click({ timeout: 1000 });
    await expect(page.locator("html")).toHaveAttribute("data-style", "lounge", { timeout: 1000 });
  }).toPass();
  // Lounge has its own light and dark: the theme choice stays available.
  const themes = card.getByRole("radiogroup", { name: A.title });
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await themes.getByText(A.dark, { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await bg()).toBe("rgb(11, 4, 7)");
  await themes.getByText(A.light, { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await bg()).toBe("rgb(246, 241, 234)");
  await themes.getByText(A.dark, { exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-style", "lounge");
  // No tilted labels in the lounge: buttons sit straight.
  const tilt = await page
    .locator("button, a")
    .filter({ visible: true })
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).rotate).filter((r) => r !== "none"));
  expect(tilt).toEqual([]);
  await page.screenshot({ path: `screenshots/settings-lounge-${testInfo.project.name}.png` });
  await styles.getByText(A.playful, { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-style", "playful");
});

test("Lounge tab bar: a floating pill, the open tab grows into a chip with its name (preview)", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("mobile"), "the tab bar is the phone layout");
  await page.addInitScript(() => localStorage.setItem("amor-style", "lounge"));
  await page.goto(`${APP}/discover/sample`);
  const bar = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  const tabs = bar.getByRole("link");
  const active = bar.locator("a[aria-current=page]");
  await expect(active).toHaveCount(1);
  // Every tab keeps its name for screen readers; only the open one shows it.
  for (const t of await tabs.all()) await expect(t).toHaveAccessibleName(/\S/);
  const shown = await tabs.evaluateAll((els) =>
    els.map(
      (e) => (e.querySelector("[data-tab-label]") as HTMLElement).getBoundingClientRect().width > 1,
    ),
  );
  expect(shown.filter(Boolean)).toHaveLength(1);
  const chip = await active.evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(chip).toBe("rgb(217, 178, 106)");
  const box = (await bar.boundingBox())!;
  expect(box.x).toBeGreaterThan(4); // floats off the edges
  await page.screenshot({ path: `screenshots/lounge-tabbar-${testInfo.project.name}.png` });
});
