import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  checkinOf,
  createMember,
  hasDataApi,
  makeMatch,
  makePastDate,
  makeSpot,
} from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const H = app.dates.homeSafe;
test.use({ storageState: { cookies: [], origins: [] } });
test("'Yes, I'm home' is saved: the note doesn't come back on other pages or after a reload", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "one size is enough for this flow");
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
  const tag = Math.random().toString(36).slice(2, 6);
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(`safe${tag}`);
  await signIn(page, email);
  const me = await activateProfile(email, { firstName: `Ada${tag}`, area: "Ibeju-Lekki" });
  const other = await createMember({ firstName: `Mo${tag}`, gender: "man", area: "Ibeju-Lekki" });
  const match = await makeMatch(me, other);
  const plan = await makePastDate(match, other, await makeSpot(`Safe Spot ${tag}`, "Ibeju-Lekki"));

  await page.goto(`${APP}/discover`);
  const note = page.getByRole("region", { name: H.title.replace("{name}", `Mo${tag}`) });
  await expect(note).toBeVisible();
  await note.getByRole("button", { name: H.yes }).click();
  await expect(note).toBeHidden();
  await expect.poll(() => checkinOf(plan, me)).toBe("safe");

  for (const path of ["/chats", "/dates", "/profile", "/discover"]) {
    await page.goto(`${APP}${path}`);
    await expect(
      page.getByRole("region", { name: H.title.replace("{name}", `Mo${tag}`) }),
    ).toHaveCount(0);
  }
  await page.reload();
  await expect(
    page.getByRole("region", { name: H.title.replace("{name}", `Mo${tag}`) }),
  ).toHaveCount(0);
});

test("the check-in address only takes JSON from a signed-in member", async ({ page }) => {
  await page.goto(`${APP}/sign-in`);
  const post = (body: string, type: string) =>
    page.evaluate(
      async ([b, t]) =>
        (await fetch("/api/checkin", { method: "POST", headers: { "content-type": t! }, body: b }))
          .status,
      [body, type],
    );
  const plan = "00000000-0000-4000-8000-000000000001";
  expect(await post(`planId=${plan}&answer=safe`, "application/x-www-form-urlencoded")).toBe(415);
  expect(await post(JSON.stringify({ planId: plan, answer: "safe" }), "application/json")).toBe(
    401,
  );
  expect(await post(JSON.stringify({ planId: "x", answer: "safe" }), "application/json")).toBe(400);
});
