import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const R = app.settings.readReceipts;

test("Settings has a read receipts switch, on by default (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: R.title });
  const toggle = card.getByRole("switch", { name: R.label });
  await expect(toggle).toBeChecked();
  await expect(card.getByText(R.body)).toBeVisible();
  await card.getByText(R.label, { exact: true }).click(); // the label is what people tap
  await expect(toggle).not.toBeChecked();
});
