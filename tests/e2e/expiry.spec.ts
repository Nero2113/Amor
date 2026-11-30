import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, createMember, hasDataApi, makeMatch } from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("the 72-hour job needs its secret, and new matches show the time left", async ({
  page,
  request,
}) => {
  const job = `${APP}/api/jobs/expire-matches`;
  expect((await request.post(job)).status(), "no secret, no job").toBe(401);
  const run = await request.post(job, { headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });
  expect(run.status()).toBe(200);
  expect(await run.json()).toEqual({ expired: expect.any(Number), warned: expect.any(Number) });

  const tag = Math.random().toString(36).slice(2, 6);
  const email = newEmail("expiry");
  await signIn(page, email);
  const me = await activateProfile(email, {
    firstName: `Exp${tag}`,
    gender: "man",
    interestedIn: ["men"],
    area: "Ibeju-Lekki",
  });
  const other = await createMember({
    firstName: `New${tag}`,
    gender: "man",
    interestedIn: ["men"],
    area: "Ibeju-Lekki",
  });
  await makeMatch(me, other, 61); // 11 hours left
  await page.goto(`${APP}/likes`);
  const card = page.getByRole("link", { name: app.likes.open.replace("{name}", `New${tag}`) });
  await expect(card).toContainText(/1[01]h \d+m left to say hi/);
});
