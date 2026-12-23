import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("you can change what you love and can't stand from your profile", async ({ page }) => {
  const email = newEmail("tastes-edit");
  await signIn(page, email);
  await activateProfile(email, { firstName: "Kemi" }); // loves jollof, suya, beach days
  await page.goto(`${APP}/profile`);
  const book = page.getByTestId("scrapbook");
  const loves = book.getByRole("list", { name: app.profile.loves });
  await expect(loves.getByRole("listitem")).toHaveText(["🍛 Jollof", "🍢 Suya", "🏖️ Beach days"]);
  await page.getByRole("link", { name: app.profile.edit }).click(); // Edit profile › Loves
  await page
    .getByRole("link", { name: new RegExp(app.profile.editor.sections.tastes.title) })
    .click();
  await expect(page).toHaveURL(`${APP}/profile/tastes`);
  const tap = (where: string, name: string) =>
    page.getByTestId(where).getByRole("button", { name, exact: true }).click();
  await tap("tastes-love", "Suya"); // off
  await tap("tastes-love", "Gym");
  await tap("tastes-hate", "Traffic");
  await page.getByRole("button", { name: app.onboarding.steps.tastes.save }).click();
  await expect(page).toHaveURL(`${APP}/profile`);
  await expect(loves.getByRole("listitem")).toHaveText(["🍛 Jollof", "🏖️ Beach days", "🏋️ Gym"]);
  await expect(
    book.getByRole("list", { name: app.profile.hates }).getByRole("listitem"),
  ).toHaveText(["🚦 Traffic"]);
});
