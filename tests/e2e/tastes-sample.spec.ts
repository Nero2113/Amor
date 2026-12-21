import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const T = app.onboarding.steps.tastes;
// Someone still onboarding (finished members are sent to Discover from onboarding pages).
test.use({ storageState: { cookies: [], origins: [] } });

test("loves and can't stand: 3 to 5 loves, up to 5 can't-stands, never both", async ({
  page,
}, testInfo) => {
  await signIn(page, newEmail("tastes"), undefined, { onboarded: false });
  await page.waitForURL(/\/onboarding/); // sign-in has finished redirecting
  // The sign-in redirect can still be settling and abort the first visit: retry it.
  await expect(async () => {
    await page.goto(`${APP}/onboarding/tastes/sample`);
  }).toPass();
  await expect(page.getByRole("heading", { level: 1, name: T.title })).toBeVisible({
    timeout: 15000,
  });
  const loves = page.getByTestId("tastes-love");
  const hates = page.getByTestId("tastes-hate");
  const next = page.getByRole("button", { name: app.onboarding.next });
  const tap = async (where: typeof loves, name: string) =>
    where.getByRole("button", { name, exact: true }).click();
  await expect(next).toBeDisabled();
  await expect(async () => {
    await tap(loves, "Jollof");
    await expect(loves.getByRole("button", { name: "Jollof", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 500 },
    );
  }).toPass(); // the first tap can land before the page is ready
  await tap(loves, "Suya");
  await expect(next).toBeDisabled(); // 2 loves
  await tap(loves, "Owambe");
  await expect(next).toBeEnabled(); // 3 loves
  await tap(loves, "Afrobeats");
  await tap(loves, "Beach days");
  await expect(page.getByText(`${T.lovesHint} · ${T.count.replace("{n}", "5")}`)).toBeVisible();
  await expect(loves.getByRole("button", { name: "Gym", exact: true })).toBeDisabled();
  // Owambe (either side) as a can't-stand takes it out of the loves.
  await tap(hates, "Owambe");
  await expect(loves.getByRole("button", { name: "Owambe", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(hates.getByRole("button", { name: "Owambe", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await tap(hates, "Ghosting");
  // Each list only offers its own side: no Ghosting to love, no Detty December to hate.
  await expect(loves.getByRole("button", { name: "Ghosting", exact: true })).toHaveCount(0);
  await expect(hates.getByRole("button", { name: "Detty December", exact: true })).toHaveCount(0);
  await expect(hates.getByRole("button", { name: "Jollof", exact: true })).toHaveCount(0);
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `screenshots/tastes-${testInfo.project.name}.png`,
    fullPage: true,
  });
});
