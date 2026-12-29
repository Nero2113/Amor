import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const F = app.discover.filters;

test("Filters on Discover: free members see them as Amor Plus (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/discover/sample`);
  const sheet = page.getByRole("dialog", { name: F.title });
  await expect(async () => {
    await page.getByRole("button", { name: F.open }).click({ timeout: 1000 });
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(sheet.getByRole("checkbox", { name: F.media })).toBeDisabled();
  // NIN checks are coming soon, so nobody is verified yet: no "Verified only" to offer.
  await expect(sheet.getByRole("checkbox", { name: F.verified })).toHaveCount(0);
  await expect(sheet.getByRole("link", { name: F.unlock })).toHaveAttribute(
    "href",
    "/plus?from=filters",
  );
  await page.screenshot({ path: `screenshots/plus-filters-free-${testInfo.project.name}.png` });
  const r = await new AxeBuilder({ page }).include("dialog[open]").analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
});

test("with Plus, filters save (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample?plus=1`);
  const sheet = page.getByRole("dialog", { name: F.title });
  await expect(async () => {
    await page.getByRole("button", { name: F.open }).click({ timeout: 1000 });
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(sheet.getByRole("checkbox", { name: F.verified })).toHaveCount(0);
  await sheet.getByRole("checkbox", { name: F.media }).check();
  await sheet.getByLabel(F.heightMin).selectOption("70");
  await sheet.getByRole("button", { name: F.save }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: F.open })).toContainText("2");
});
