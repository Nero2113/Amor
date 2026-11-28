import { expect, type Page } from "@playwright/test";
import app from "../../../src/content/app.json";
import { codeFor, newEmail } from "./mailbox";

export const APP = "http://app.localhost:3000";

/** Signs in through the real screens: email → code from the test mailbox → the app. */
export async function signIn(page: Page, email = newEmail(), startAt = `${APP}/sign-in`) {
  await page.goto(startAt);
  await page.getByLabel(app.signIn.emailLabel).fill(email);
  const since = Date.now();
  await page.getByRole("button", { name: app.signIn.submit }).click();
  await expect(page).toHaveURL(/\/sign-in\/code/);
  await page.getByLabel(app.code.codeLabel).fill(await codeFor(email, since));
  await page.getByRole("button", { name: app.code.submit }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  return email;
}
