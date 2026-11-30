import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const P = app.settings.push;

test("Settings has a notifications card that explains iPhone setup", async ({ page }) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByTestId("push-card");
  await expect(card.getByRole("heading", { name: P.title })).toBeVisible();
  await expect(card.getByText(P.iphone)).toBeVisible();
  // Without push keys configured (local, tests) it says so rather than offering a dead button.
  await expect(card.getByRole("status")).toHaveText(P.notReady);
  const r = await new AxeBuilder({ page }).include("[data-testid=push-card]").analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
});
