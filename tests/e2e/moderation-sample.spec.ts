import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const M = app.moderation;

async function clean(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

test("the queue: urgent first, overdue in red", async ({ page }, testInfo) => {
  await page.goto(`${APP}/moderation/sample`);
  const items = page.getByRole("list", { name: M.queue }).getByRole("link");
  await expect(items).toHaveCount(3);
  await expect(items.first()).toContainText(M.urgent);
  await expect(items.first()).toContainText("Femi");
  await expect(items.first().getByTestId("due")).toContainText(/Overdue by/);
  await expect(items.nth(1).getByTestId("due")).toContainText(/Due \d+h/);
  await clean(page);
  await page.screenshot({ path: `screenshots/moderation-queue-${testInfo.project.name}.png` });
});

test("a report: the copied chat with flags; a decision needs a reason", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/moderation/reports/sample`);
  await expect(page.getByRole("heading", { level: 1, name: "Kunle" })).toBeVisible();
  // Where and when their date was (copied when the report was made).
  const date = page.getByRole("region", { name: M.datePlan });
  await expect(date).toContainText("Terra Kulture");
  await expect(date).toContainText("Sat 5 Dec, 2:00pm");
  await expect(page.getByTestId("flag").filter({ hasText: M.flagMoney })).toBeVisible();
  await expect(page.getByTestId("flag").filter({ hasText: M.flagOffApp })).toBeVisible();
  await expect(async () => {
    await page.getByRole("radio", { name: M.actions.suspend }).check();
    await expect(page.getByLabel(M.days)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByLabel(M.days).locator("option")).toHaveText([
    M.dayOption,
    "3 days",
    "7 days",
    "30 days",
  ]);
  await page.getByRole("button", { name: M.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: M.needWhy })).toBeVisible();
  // A refused submit keeps what the moderator chose (never silently back to "Warn").
  await expect(page.getByRole("radio", { name: M.actions.suspend })).toBeChecked();
  await expect(page.getByLabel(M.days)).toBeVisible();
  await clean(page);
  await page.screenshot({
    path: `screenshots/moderation-report-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.getByLabel(M.whyLabel).fill("Asked for money twice");
  await page.getByRole("button", { name: M.submit }).click();
  await expect(page.getByRole("status")).toHaveText(M.done);
});
