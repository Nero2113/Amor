import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi, makeStaff } from "./support/admin";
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

test("search the list, and add your own when something's missing", async ({ page }) => {
  const T = app.onboarding.steps.tastes;
  const email = newEmail("tastes-own");
  await signIn(page, email);
  await activateProfile(email, { firstName: "Kemi" }); // loves jollof, suya, beach days
  await page.goto(`${APP}/profile/tastes`);
  const loves = page.getByTestId("tastes-love");

  // Search narrows both lists.
  await page.getByRole("searchbox", { name: T.search }).fill("jol");
  await expect(loves.getByRole("button", { name: "Jollof", exact: true })).toBeVisible();
  await expect(loves.getByRole("button", { name: "Suya", exact: true })).toBeHidden();
  // Nothing found: offer to add it.
  // Letters only (the label rule), different every run.
  const nick = `Boli ${String(Date.now() % 100000).replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)))}`;
  await page.getByRole("searchbox", { name: T.search }).fill(nick);
  await expect(page.getByText(T.own.none)).toBeVisible();
  await page.getByRole("searchbox", { name: T.search }).fill("");

  // Add your own love: it's picked straight away.
  await page.getByRole("button", { name: T.own.open }).first().click(); // the loves list's
  const form = page.getByRole("group", { name: T.own.titleLove });
  await form.getByLabel(T.own.label).fill("Ashawo");
  await form.getByRole("button", { name: T.own.add }).click();
  await expect(form.getByRole("alert")).toHaveText(T.own.problems.blocked);
  await form.getByLabel(T.own.label).fill(nick);
  await form.getByLabel(T.own.emoji).fill("🍌");
  await form.getByRole("button", { name: T.own.add }).click();
  await expect(loves.getByRole("button", { name: nick, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await loves.getByRole("button", { name: "Suya", exact: true }).click(); // make room
  await page.getByRole("button", { name: T.save }).click();
  await expect(page).toHaveURL(`${APP}/profile`);
  await expect(
    page.getByTestId("scrapbook").getByRole("list", { name: app.profile.loves }),
  ).toContainText(`🍌 ${nick}`);
});

test("staff see members' own items, most picked first, and add one to the main list", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "one size is enough for the staff flow");
  const T = app.onboarding.steps.tastes;
  const R = app.moderation.tastes;
  const word = `Ludo ${String(Date.now() % 100000).replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)))}`;
  const member = await (await browser.newContext()).newPage();
  const email = newEmail("tastes-own-member");
  await signIn(member, email);
  await activateProfile(email, { firstName: "Kemi" });
  await member.goto(`${APP}/profile/tastes`);
  await member.getByRole("button", { name: T.own.open }).first().click();
  await member.getByLabel(T.own.label).fill(word);
  await member.getByRole("button", { name: T.own.add, exact: true }).click();
  await member.getByRole("button", { name: T.save }).click();
  await expect(member).toHaveURL(`${APP}/profile`);

  const staff = await (await browser.newContext()).newPage();
  const staffEmail = newEmail("tastes-staff");
  await signIn(staff, staffEmail);
  await makeStaff(staffEmail);
  await staff.goto(`${APP}/moderation/tastes`);
  await expect(staff.getByRole("heading", { level: 1, name: R.title })).toBeVisible();
  const row = staff.getByRole("listitem").filter({ hasText: word });
  await expect(row).toContainText(R.uses.one);
  await row.getByRole("button", { name: R.add }).click();
  await expect(staff.getByRole("status")).toHaveText(R.added);
  await expect(row).toHaveCount(0);
});
