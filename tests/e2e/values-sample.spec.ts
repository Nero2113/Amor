import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { SAMPLE_VALUES } from "../../src/lib/values/sample";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const V = app.onboarding.steps.values;
// Someone still onboarding (finished members are sent to Discover from onboarding pages).
test.use({ storageState: { cookies: [], origins: [] } });

test("values: five questions, a dealbreaker switch each, Continue waits for all five", async ({
  page,
}, testInfo) => {
  await signIn(page, newEmail("values"), undefined, { onboarded: false });
  await page.waitForURL(/\/onboarding/);
  // The sign-in redirect can still be settling and abort the first visit: retry it.
  await expect(async () => {
    await page.goto(`${APP}/onboarding/values/sample`);
  }).toPass();
  await expect(page.getByRole("heading", { level: 1, name: V.title })).toBeVisible({
    timeout: 15000,
  });
  const next = page.getByRole("button", { name: app.onboarding.next });
  await expect(next).toBeDisabled();
  for (const [i, q] of SAMPLE_VALUES.entries()) {
    const group = page.getByRole("group", { name: q.text });
    const deal = group.getByRole("switch", { name: V.dealbreaker });
    await expect(deal).toBeDisabled(); // answer first
    await expect(async () => {
      await group.getByRole("radio", { name: q.options[0]!.label }).check();
      await expect(deal).toBeEnabled({ timeout: 500 });
    }).toPass();
    if (i === 0) await deal.check();
    if (i < 4) await expect(next).toBeDisabled();
  }
  await expect(page.getByText(V.answered.replace("{n}", "5"))).toBeVisible();
  await expect(next).toBeEnabled();
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.screenshot({
    path: `screenshots/values-${testInfo.project.name}.png`,
    fullPage: true,
  });
});
