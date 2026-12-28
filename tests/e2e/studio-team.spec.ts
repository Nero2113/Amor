import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi, makeOrganiser, makeTicketedEvent } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const T = app.studio.team;
const H = app.studio.helping;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("an organiser adds their door team, who see the events they help with and can leave", async ({
  page,
  browser,
}) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const eventName = `Door Night ${tag}`;
  const organisation = `Team ${tag}`;

  // The helper has an Amor account but no dating profile and isn't an organiser.
  const helperContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const helper = await helperContext.newPage();
  const helperEmail = newEmail(`door${tag}`);
  await signIn(helper, helperEmail, undefined, { onboarded: false });
  await expect(helper.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(helper).toHaveURL(/\/onboarding\/consent/);
  await helper.goto(`${APP}/studio`);
  await expect(helper.getByLabel(app.organise.fields.organisation)).toBeVisible();
  await expect(helper.getByRole("region", { name: H.title })).toHaveCount(0);

  const email = newEmail(`boss${tag}`);
  await signIn(page, email);
  const organiser = await makeOrganiser(email, organisation);
  await makeTicketedEvent(organiser, eventName);
  await page.goto(`${APP}/studio`);
  const card = page.getByRole("region", { name: T.title });
  await expect(card.getByText(T.empty)).toBeVisible();

  // An email with no account gets the same answer, and nothing is added.
  await card.getByLabel(T.email).fill(newEmail(`ghost${tag}`));
  await card.getByRole("button", { name: T.add }).click();
  await expect(card.getByRole("status")).toHaveText(T.added);
  await expect(card.getByTestId("team-member")).toHaveCount(0);

  await card.getByLabel(T.email).fill(helperEmail);
  await card.getByLabel(T.role).selectOption({ label: T.roles.door });
  await card.getByRole("button", { name: T.add }).click();
  await expect(card.getByRole("status")).toHaveText(T.added);
  const member = card.getByTestId("team-member");
  await expect(member).toContainText(helperEmail);
  await expect(member).toContainText(T.roles.door);
  await axe(page);

  await helper.reload();
  const helping = helper.getByRole("region", { name: H.title });
  await expect(helping).toContainText(organisation);
  await expect(helping).toContainText(T.roles.door);
  await expect(helping).toContainText(eventName);
  await axe(helper);

  await helping
    .getByRole("button", { name: H.leave.replace("{organisation}", organisation) })
    .click();
  await expect(helper.getByRole("region", { name: H.title })).toHaveCount(0);
  await page.reload();
  await expect(card.getByText(T.empty)).toBeVisible();

  // Added again as co-host, then removed by the organiser.
  await card.getByLabel(T.email).fill(helperEmail);
  await card.getByLabel(T.role).selectOption({ label: T.roles.cohost });
  await card.getByRole("button", { name: T.add }).click();
  await expect(member).toContainText(T.roles.cohost);
  await card.getByRole("button", { name: T.removeLabel.replace("{email}", helperEmail) }).click();
  await expect(card.getByText(T.empty)).toBeVisible();
  await axe(page);
  await helper.reload();
  await expect(helper.getByRole("region", { name: H.title })).toHaveCount(0);
  await helperContext.close();
});
