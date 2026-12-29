import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const M = app.moderation.media;

test("staff check event posters and trailers: approve, or decline with a reason (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/moderation/media/sample`);
  await expect(page.getByRole("heading", { level: 1, name: M.title })).toBeVisible();
  const items = page.getByTestId("media-item");
  await expect(items).toHaveCount(2);
  await expect(items.first().getByRole("img")).toBeVisible();
  await expect(items.nth(1).locator("video")).toHaveCount(1);
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);

  await items.first().getByRole("button", { name: M.approve }).click();
  await expect(page.getByRole("status")).toHaveText(M.approved);
  await expect(items).toHaveCount(1);

  await items.first().getByRole("button", { name: M.decline }).click();
  await items.first().getByRole("button", { name: M.confirmDecline }).click();
  await expect(page.getByText(M.needReason)).toBeVisible();
  await items.first().getByLabel(M.reasonLabel).fill("Shows a phone number");
  await items.first().getByRole("button", { name: M.confirmDecline }).click();
  await expect(page.getByRole("status")).toHaveText(M.declined);
  await expect(page.getByText(M.empty)).toBeVisible();
});
