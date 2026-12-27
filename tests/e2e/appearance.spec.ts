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
