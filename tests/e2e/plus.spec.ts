import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, createMember, hasDataApi, makeLike } from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const P = app.plus;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("Amor Plus: pay with a card that renews, see who likes you, cancel and keep the month", async ({
  page,
  isMobile,
  request,
}) => {
  test.skip(isMobile, "one size is enough for the real payment flow (the previews cover phones)");
  const tag = Math.random().toString(36).slice(2, 6);
  const email = newEmail("plus");
  await signIn(page, email);
  const me = await activateProfile(email, {
    firstName: `Ada${tag}`,
    gender: "woman",
    interestedIn: ["men"],
    area: "Yaba",
  });
  const liker = await createMember({
    firstName: `Bayo${tag}`,
    gender: "man",
    interestedIn: ["women"],
    area: "Yaba",
  });
  await makeLike(liker, me);

  // Free: a count, no names.
  await page.goto(`${APP}/likes`);
  const likes = page.getByRole("region", { name: P.likes.title });
  await expect(likes).toContainText(P.likes.countOne);
  await expect(likes).not.toContainText(`Bayo${tag}`);

  // Pay through the stand-in Paystack, renewing automatically.
  await likes.getByRole("link", { name: P.likes.unlock }).click();
  await page.getByRole("button", { name: P.auto }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:4010\/checkout\//);
  await page.getByRole("button", { name: "Pay (test)" }).click();
  const status = page.getByTestId("plus-status");
  await expect(status).toContainText(P.activeShort, { timeout: 20_000 });
  await expect(status).toContainText("visa •••• 4081");

  // Likes you unlocks.
  await page.goto(`${APP}/likes`);
  await expect(page.getByTestId("liker").filter({ hasText: `Bayo${tag}` })).toBeVisible();

  // Cancel: Plus stays until the end of the month; nothing is charged.
  await page.goto(`${APP}/plus`);
  await page.getByRole("button", { name: P.cancel }).click();
  await page.getByRole("button", { name: P.cancelConfirm }).click();
  await expect(status).toContainText(P.cancelled.split(".")[0]!);
  const job = await request.post(`${APP}/api/jobs/plus`, {
    headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
  });
  expect(job.ok()).toBe(true);
  expect((await job.json()).charged).toBe(0);
});
