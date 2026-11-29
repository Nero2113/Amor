import { expect, type Page } from "@playwright/test";
import app from "../../../src/content/app.json";
import { markOnboarded } from "./admin";
import { codeFor, newEmail } from "./mailbox";

export const APP = "http://app.localhost:3000";

/**
 * Signs in through the real screens: email → code from the test mailbox → the app.
 * By default the member counts as having finished onboarding (so tab tests can run);
 * pass `onboarded: false` to sign in as a brand-new member.
 */
export async function signIn(
  page: Page,
  email = newEmail(),
  startAt = `${APP}/sign-in`,
  { onboarded = true }: { onboarded?: boolean } = {},
) {
  await page.goto(startAt);
  await page.getByLabel(app.signIn.emailLabel).fill(email);
  const since = Date.now();
  await page.getByRole("button", { name: app.signIn.submit }).click();
  await expect(page).toHaveURL(/\/sign-in\/code/);
  const code = await codeFor(email, since);
  if (onboarded) await markOnboarded(email); // before the code, so the new login token carries it
  await page.getByLabel(app.code.codeLabel).fill(code);
  await page.getByRole("button", { name: app.code.submit }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
  return email;
}
