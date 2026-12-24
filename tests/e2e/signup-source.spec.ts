import { expect, test } from "@playwright/test";
import { SOURCE_COOKIE } from "../../src/lib/marketing/source";
import app from "../../src/content/app.json";
import { hasDataApi, signupSourceOf } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const SITE = "http://localhost:3000";
test.use({ storageState: { cookies: [], origins: [] } });

const tag = async (page: import("@playwright/test").Page) =>
  (await page.context().cookies()).find((c) => c.name === SOURCE_COOKIE)?.value;

test("a tagged link is remembered, and the first tag wins", async ({ page }) => {
  await page.goto(`${APP}/?from=TikTok-EP3`);
  expect(await tag(page)).toBe("tiktok-ep3");
  await page.goto(`${APP}/?utm_source=instagram`);
  expect(await tag(page)).toBe("tiktok-ep3"); // the first post that brought them gets the credit
});

test("the website passes the tag on to the app's Join buttons", async ({ page }) => {
  await page.goto(`${SITE}/?from=x-thread`);
  expect(await tag(page)).toBe("x-thread");
  const join = page.getByTestId("hero-cta");
  await expect(join).toHaveAttribute("href", /[?&]from=x-thread(&|$)/);
});

test("untagged visits leave no tag", async ({ page }) => {
  await page.goto(`${APP}/`);
  expect(await tag(page)).toBeUndefined();
});

test("signing up after a tagged link saves the tag against the new member", async ({ page }) => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
  await page.goto(`${APP}/?from=tiktok-ep3`);
  const email = newEmail("source");
  await signIn(page, email, `${APP}/sign-in`, { onboarded: false });
  await expect(page).toHaveURL(`${APP}/onboarding/consent`);
  for (const item of app.onboarding.steps.consent.items)
    await page.getByText(item, { exact: true }).click();
  await page.getByRole("button", { name: app.onboarding.steps.consent.cta }).click();
  await expect(page).toHaveURL(`${APP}/onboarding/about`);
  await expect.poll(() => signupSourceOf(email)).toBe("tiktok-ep3");
});
