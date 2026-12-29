import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const ED = app.profile.editor;
const P = app.onboarding.steps.photos;
const E = app.photos.editor;
const darkroom = (page: Page) => page.getByRole("dialog");

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

const photo = (hue: number) =>
  sharp({
    create: { width: 900, height: 1200, channels: 3, background: { r: hue, g: 120, b: 90 } },
  })
    .jpeg()
    .toBuffer();

async function finishedMember(page: Page) {
  const email = newEmail("edit");
  await signIn(page, email);
  await activateProfile(email, { firstName: "Ada" });
}

test("Edit profile lists every part of the profile and is accessible", async ({ page }) => {
  await finishedMember(page);
  await page.goto(`${APP}/profile`);
  await page.getByRole("link", { name: app.profile.edit }).click();
  await expect(page).toHaveURL(`${APP}/profile/edit`);
  for (const s of Object.values(ED.sections))
    await expect(page.getByRole("link", { name: new RegExp(s.title) })).toBeVisible();
  const scan = await new AxeBuilder({ page }).analyze();
  expect(scan.violations).toEqual([]);
});

test("photos can be added and changed after sign-up, and need at least two", async ({ page }) => {
  await finishedMember(page);
  await page.goto(`${APP}/profile/photos`);
  // One photo is not enough to save.
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: P.addLabel.replace("{n}", "1") }).click();
  (await chooser).setFiles([{ name: "a.jpg", mimeType: "image/jpeg", buffer: await photo(200) }]);
  await darkroom(page)
    .getByRole("button", { name: new RegExp(`^(${E.tapeIn}|${E.useAnyway})$`) })
    .click();
  await expect(page.getByTestId("photo-count")).toHaveText(P.count.replace("{n}", "1"), {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: ED.save }).click();
  await expect(page.getByText(P.minError)).toBeVisible();

  const second = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: P.addLabel.replace("{n}", "2") }).click();
  (await second).setFiles([{ name: "b.jpg", mimeType: "image/jpeg", buffer: await photo(60) }]);
  await darkroom(page)
    .getByRole("button", { name: new RegExp(`^(${E.tapeIn}|${E.useAnyway})$`) })
    .click();
  await expect(page.getByTestId("photo-count")).toHaveText(P.count.replace("{n}", "2"), {
    timeout: 20_000,
  });
  await page.getByRole("button", { name: ED.save }).click();
  await expect(page).toHaveURL(`${APP}/profile?saved=1`);
  await expect(page.getByText(ED.saved)).toBeVisible();
});

test("prompt answers can be changed and save back to the profile", async ({ page }) => {
  await finishedMember(page);
  await page.goto(`${APP}/profile/prompts`);
  const answer = page.locator("#answer1");
  await answer.fill("Suya at midnight, then a long walk.");
  await page.getByRole("button", { name: ED.save }).click();
  await expect(page).toHaveURL(`${APP}/profile?saved=1`);
  await expect(page.getByText("Suya at midnight, then a long walk.")).toBeVisible();
});

test("the voice intro page opens from Edit profile and returns to it", async ({ page }) => {
  await finishedMember(page);
  await page.goto(`${APP}/profile/edit`);
  await page.getByRole("link", { name: new RegExp(ED.sections.voice.title) }).click();
  await expect(page).toHaveURL(`${APP}/profile/voice`);
  await page.getByRole("button", { name: ED.done }).click();
  await expect(page).toHaveURL(`${APP}/profile/edit`);
});
