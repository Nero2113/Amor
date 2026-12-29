import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi, makeOrganiser, makeStaff, setUpPayouts } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const G = app.moderation.organisers;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("staff see which approved organisers have set up payouts, never the bank details", async ({
  browser,
  page,
}) => {
  const tag = `${Date.now()}`.slice(-6);
  const organiser = async (organisation: string) => {
    const other = await (await browser.newContext()).newPage();
    const email = newEmail("organiser");
    await signIn(other, email);
    const id = await makeOrganiser(email, organisation);
    await other.context().close();
    return id;
  };
  await setUpPayouts(await organiser(`Paid Up ${tag}`));
  await organiser(`Not Yet ${tag}`);

  const adminEmail = newEmail("admin");
  await signIn(page, adminEmail);
  await makeStaff(adminEmail, "admin");
  await page.goto(`${APP}/moderation/organisers`);
  const row = (name: string) => page.getByTestId("organiser").filter({ hasText: name });
  await expect(row(`Paid Up ${tag}`)).toContainText(G.payoutsYes);
  await expect(row(`Not Yet ${tag}`)).toContainText(G.payoutsNo);
  await expect(page.locator("body")).not.toContainText(/Test Bank|TEST ORGANISER|6789/);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
});
