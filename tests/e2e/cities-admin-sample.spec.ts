import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const C = app.moderation.cities;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test("admins see who's waiting in each city and open one after confirming (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/moderation/cities/sample`);
  const abuja = page.getByTestId("city-abuja");
  await expect(abuja.getByText(C.closed)).toBeVisible();
  await expect(abuja.getByText("412")).toBeVisible();
  await expect(abuja.getByText(C.verified.replace("{n}", "266"))).toBeVisible();
  await expect(page.getByText("ibadan")).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.screenshot({
    path: `screenshots/cities-admin-${testInfo.project.name}.png`,
    fullPage: true,
  });

  await abuja.getByRole("button", { name: C.openButton.replace("{city}", "Abuja") }).click();
  const dialog = page.getByRole("alertdialog", { name: C.confirmTitle.replace("{city}", "Abuja") });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: C.cancel })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(abuja.getByText(C.closed)).toBeVisible();

  await abuja.getByRole("button", { name: C.openButton.replace("{city}", "Abuja") }).click();
  await page.getByRole("button", { name: C.confirm.replace("{city}", "Abuja") }).click();
  await expect(page.getByRole("status")).toHaveText(C.opened.replace("{city}", "Abuja"));
  await expect(abuja.getByText(C.open, { exact: true })).toBeVisible();
});
