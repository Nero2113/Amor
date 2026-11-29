import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const F = app.discover.filters;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("the deck's age range is saved", async ({ page }) => {
  const email = newEmail("filters");
  await signIn(page, email);
  await activateProfile(email);
  await page.goto(`${APP}/discover`);
  await page.getByRole("button", { name: F.open }).click();
  await expect(page.getByLabel(F.from, { exact: true })).toHaveValue("18"); // everyone 18+ by default
  await page.getByLabel(F.from, { exact: true }).fill("25");
  await page.getByLabel(F.to, { exact: true }).fill("35");
  await page.getByRole("button", { name: F.save }).click();
  await expect(page.getByRole("status").filter({ hasText: F.saved })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: F.open }).click();
  await expect(page.getByLabel(F.from, { exact: true })).toHaveValue("25");
  await expect(page.getByLabel(F.to, { exact: true })).toHaveValue("35");
});
