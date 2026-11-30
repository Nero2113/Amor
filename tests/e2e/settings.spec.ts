import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import app from "../../src/content/app.json";
import {
  activateProfile,
  backdateDeletion,
  hasDataApi,
  photoFiles,
  putTestPhoto,
  userExists,
} from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const S = app.settings;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

/** A signed-in member with a finished profile, in their own browser context. */
async function member(browser: Browser, tag: string, firstName: string) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(tag);
  await signIn(page, email);
  const id = await activateProfile(email, { firstName });
  return { page, id };
}
const sees = async (page: Page, id: string) => {
  await page.goto(`${APP}/people/${id}`);
  await expect(
    page.getByTestId("person-not-found").or(page.getByTestId("full-profile")),
  ).toBeVisible();
  return (await page.getByTestId("full-profile").count()) > 0;
};

test("pausing hides you from everyone straight away; resuming brings you back", async ({
  browser,
}, testInfo) => {
  const ada = await member(browser, "pause-a", "Ada");
  const bayo = await member(browser, "pause-b", "Bayo");
  expect(await sees(ada.page, bayo.id)).toBe(true);

  await bayo.page.goto(`${APP}/settings`);
  await bayo.page.screenshot({
    path: `screenshots/settings-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await bayo.page.getByRole("button", { name: S.pause.pauseCta }).click();
  await expect(bayo.page.getByTestId("visibility")).toHaveText(S.pause.on);
  expect(await sees(ada.page, bayo.id)).toBe(false);

  await bayo.page.getByRole("button", { name: S.pause.resume }).click();
  await expect(bayo.page.getByTestId("visibility")).toHaveText(S.pause.off);
  expect(await sees(ada.page, bayo.id)).toBe(true);
});

test("notification choices are saved", async ({ browser }) => {
  const { page } = await member(browser, "notify", "Temi");
  await page.goto(`${APP}/settings`);
  await page.getByText(S.notifications.mixers, { exact: true }).click(); // turn mixers off
  await page.getByRole("button", { name: S.notifications.save }).click();
  await expect(page.getByRole("status").filter({ hasText: S.notifications.saved })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: S.notifications.mixers })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: S.notifications.messages })).toBeChecked();
});

test("deleting hides you now and can be undone within 14 days", async ({ browser }) => {
  const ada = await member(browser, "del-a", "Ada");
  const bayo = await member(browser, "del-b", "Bayo");
  await bayo.page.goto(`${APP}/settings`);
  await bayo.page.getByRole("button", { name: S.delete.cta }).click();
  await expect(bayo.page.getByText(S.delete.sure)).toBeVisible();
  await bayo.page.getByRole("button", { name: S.delete.confirm }).click();
  const in14 = new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date(Date.now() + 14 * 86_400_000));
  await expect(bayo.page.getByTestId("deletion-pending")).toContainText(in14);
  expect(await sees(ada.page, bayo.id)).toBe(false);

  await bayo.page.getByRole("button", { name: S.delete.undo }).click();
  await expect(bayo.page.getByRole("button", { name: S.delete.cta })).toBeVisible();
  expect(await sees(ada.page, bayo.id)).toBe(true);
});

test("after 14 days the erasure job removes the account and its files", async ({
  browser,
  request,
}) => {
  const chi = await member(browser, "erase", "Chi");
  await putTestPhoto(
    chi.id,
    await sharp({ create: { width: 8, height: 8, channels: 3, background: "#f60" } })
      .webp()
      .toBuffer(),
  );
  expect(await photoFiles(chi.id)).toEqual(["test.webp"]);
  await chi.page.goto(`${APP}/settings`);
  await chi.page.getByRole("button", { name: S.delete.cta }).click();
  await chi.page.getByRole("button", { name: S.delete.confirm }).click();
  await expect(chi.page.getByTestId("deletion-pending")).toBeVisible();

  const job = `${APP}/api/jobs/erase-accounts`;
  expect((await request.post(job)).status(), "no secret, no job").toBe(401);
  expect((await request.post(job, { headers: { authorization: "Bearer wrong" } })).status()).toBe(
    401,
  );

  // Not yet: 13 days in.
  await backdateDeletion(chi.id, 13);
  await request.post(job, { headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });
  expect(await userExists(chi.id)).toBe(true);

  // 15 days in: erased, files and all.
  await backdateDeletion(chi.id, 15);
  const res = await request.post(job, { headers: { authorization: `Bearer ${TEST_CRON_SECRET}` } });
  expect(res.status()).toBe(200);
  expect((await res.json()).failed).toBe(0);
  expect(await userExists(chi.id)).toBe(false);
  expect(await photoFiles(chi.id)).toEqual([]);
});
