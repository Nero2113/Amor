import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  addToTeam,
  checkInTo,
  createMember,
  hasDataApi,
  makeMatch,
  makeOrganiser,
  makeTicketedEvent,
  paidTicketFor,
  savePayouts,
  setEventTimes,
} from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const S = app.studio.stats;
const HOUR = 3_600_000;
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

/** Open an event's numbers and give back the panel. */
async function numbers(within: Locator, name: string) {
  await within.getByRole("button", { name: S.showLabel.replace("{event}", name) }).click();
  return within.getByRole("region", { name: S.label.replace("{event}", name) });
}
const value = (panel: Locator, label: string) =>
  panel.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd");

test("an organiser and co-host see how an event did, in counts only", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Stats Night ${tag}`;
  const fresh = () => browser.newContext({ storageState: { cookies: [], origins: [] } });

  const email = newEmail(`boss${tag}`);
  await signIn(page, email);
  const organiser = await makeOrganiser(email, `Counts ${tag}`);
  await savePayouts(organiser);
  const event = await makeTicketedEvent(organiser, name);
  const guests: string[] = [];
  for (const firstName of ["Ada", "Bola", "Chidi", "Dayo", "Efe"])
    guests.push(await createMember({ firstName, area: "Yaba" }));
  const [ada, bola, chidi] = guests as [string, string, string];
  await paidTicketFor(event.id, event.standard, ada, 500_000);
  await paidTicketFor(event.id, event.standard, bola, 500_000);
  await paidTicketFor(event.id, event.vip, chidi, 1_500_000);

  // A member opens the event's page, twice: one view.
  const memberContext = await fresh();
  const member = await memberContext.newPage();
  const memberEmail = newEmail(`fan${tag}`);
  await signIn(member, memberEmail);
  await activateProfile(memberEmail, { firstName: "Fan", area: "Yaba" });
  await member.goto(`${APP}/events/${event.id}`);
  await expect(member.getByRole("heading", { level: 1, name })).toBeVisible();
  await member.reload();
  await expect(member.getByRole("heading", { level: 1, name })).toBeVisible();
  await memberContext.close();

  // Before the event.
  await page.goto(`${APP}/studio`);
  const card = page.getByTestId("org-event").filter({ hasText: name });
  let panel = await numbers(card, name);
  await expect(value(panel, S.views)).toHaveText("1");
  await expect(value(panel, S.sold.replace("{type}", "Standard"))).toHaveText("2");
  await expect(value(panel, S.sold.replace("{type}", "VIP"))).toHaveText("1");
  await expect(value(panel, S.earnings)).toHaveText("₦22,500");
  await expect(value(panel, S.checkins)).toHaveText(S.later);
  await expect(value(panel, S.matches)).toHaveText(S.later);
  await axe(page);

  // It's over, past the door's last hour: five checked in and two of them matched.
  await setEventTimes(event.id, new Date(Date.now() - 4 * HOUR), new Date(Date.now() - 2 * HOUR));
  await checkInTo(event.id, guests);
  await makeMatch(ada, bola, 1);
  await page.reload();
  panel = await numbers(card, name);
  await expect(value(panel, S.checkins)).toHaveText("5");
  await expect(value(panel, S.matches)).toHaveText("1");
  await expect(panel).toContainText(S.note);
  for (const guest of ["Ada", "Bola"]) await expect(panel).not.toContainText(guest);
  await axe(page);
  await card.getByRole("button", { name: S.hideLabel.replace("{event}", name) }).click();
  await expect(panel).toBeHidden();

  // A co-host sees them too; the door doesn't.
  for (const role of ["cohost", "door"] as const) {
    const context = await fresh();
    const helper = await context.newPage();
    const helperEmail = newEmail(`${role}${tag}`);
    await signIn(helper, helperEmail);
    await addToTeam(organiser, helperEmail, role);
    await helper.goto(`${APP}/studio`);
    const row = helper.locator(`#helping-event-${event.id}`);
    if (role === "cohost") {
      // Ended, so kept for its numbers only: no edit, no door.
      await expect(row).toContainText(app.studio.helping.past);
      await expect(row.getByRole("button", { name: app.organise.edit })).toHaveCount(0);
      await expect(row.getByRole("link", { name: app.studio.door.open })).toHaveCount(0);
      const theirs = await numbers(row, name);
      await expect(value(theirs, S.matches)).toHaveText("1");
      await expect(value(theirs, S.earnings)).toHaveText("₦22,500");
      await axe(helper);
    } else {
      // The door's list is as it was: ended events drop off.
      await expect(helper.getByRole("region", { name: app.studio.helping.title })).toBeVisible();
      await expect(row).toHaveCount(0);
    }
    await context.close();
  }
});
