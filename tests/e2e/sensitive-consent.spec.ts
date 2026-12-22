import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const S = app.onboarding.steps.consent;
const U = app.consentUpdate;

test("sign-up asks for explicit consent to use faith and who you're interested in (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/design/consent`);
  await expect(page.getByText(S.items[3]!, { exact: true })).toBeVisible();
  expect(S.items).toHaveLength(4);
});

test("members who joined before are asked once (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/consent-update`);
  const card = page.getByRole("region", { name: U.title });
  await expect(card).toContainText(U.body);
  await expect(card.getByRole("link", { name: U.read })).toHaveAttribute("href", /\/privacy$/);
  await card.getByText(S.items[3]!, { exact: true }).click();
  await card.getByRole("button", { name: U.agree }).click();
  await expect(card).toBeHidden();
});
