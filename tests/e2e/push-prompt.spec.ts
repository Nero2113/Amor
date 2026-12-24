import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const P = app.pushPrompt;

test("Allow notifications is offered up front, not only in Settings (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/design/notifications`);
  const card = page.getByRole("region", { name: P.title });
  await expect(card).toBeVisible();
  await expect(card).toContainText(P.body);
  await page.screenshot({ path: `screenshots/push-prompt-${testInfo.project.name}.png` });
  const r = await new AxeBuilder({ page }).include("[data-testid=push-prompt]").analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  await card.getByRole("button", { name: P.allow }).click();
  await expect(page.getByRole("status")).toContainText(P.done);
});

test("Not now hides it, and it stays hidden (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/notifications`);
  const card = page.getByRole("region", { name: P.title });
  await expect(async () => {
    await card.getByRole("button", { name: P.later }).click({ timeout: 1000 });
    await expect(card).toBeHidden({ timeout: 1000 });
  }).toPass();
  await page.reload();
  await expect(page.getByTestId("push-prompt-ready")).toBeAttached();
  await expect(card).toBeHidden();
});

test("on an iPhone browser tab, it explains Add to Home Screen first (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/design/notifications?iphone=1`);
  const card = page.getByRole("region", { name: P.title });
  await expect(card).toContainText(P.iphone);
  await expect(card.getByRole("button", { name: P.allow })).toHaveCount(0);
});
