import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  createMember,
  exhaustPayout,
  fakePaystackTransfer,
  hasDataApi,
  makeOrganiser,
  makeStaff,
  makeTicketedEvent,
  paidTicketFor,
  payoutOf,
  saveOldPayouts,
  savePayouts,
  setEventTimes,
} from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const P = app.studio.payouts;
const G = app.moderation.organisers;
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

/** The 5-minute job. Straight to the server with the app's host, wherever *.localhost resolves. */
async function runJob(request: APIRequestContext) {
  const job = await request.post("http://127.0.0.1:3000/api/jobs/mixers", {
    headers: { host: "app.localhost:3000", authorization: `Bearer ${TEST_CRON_SECRET}` },
  });
  expect(job.ok()).toBe(true);
}

/** A signed-in approved organiser with an event sold on Amor, and two paid ₦5,000 tickets (₦9,000 theirs). */
async function organiserWithSales(page: Page, recipient?: (id: string) => string) {
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Payout Night ${tag}`;
  const email = newEmail(`payout${tag}`);
  await signIn(page, email);
  const organiser = await makeOrganiser(email, `Payout Events ${tag}`);
  if (recipient) await savePayouts(organiser, recipient(organiser));
  else await saveOldPayouts(organiser);
  const event = await makeTicketedEvent(organiser, name);
  for (const first of ["Ada", "Bola"])
    await paidTicketFor(
      event.id,
      event.standard,
      await createMember({ firstName: first }),
      500_000,
    );
  return { name, event, organiser, organisation: `Payout Events ${tag}` };
}
const card = (page: Page, name: string) => page.getByTestId("org-event").filter({ hasText: name });
/** 26 hours after the event ended: past the 24-hour hold. */
const ended = (id: string) =>
  setEventTimes(id, new Date(Date.now() - 30 * HOUR), new Date(Date.now() - 26 * HOUR));

test("ticket money is held until 24 hours after the event, then paid to the organiser's bank, once", async ({
  page,
  request,
}) => {
  const { name, event, organiser } = await organiserWithSales(
    page,
    (id) => `RCP_test_${id.slice(0, 8)}`,
  );
  await page.goto(`${APP}/studio`);
  const line = card(page, name).getByTestId("event-payout");
  await expect(line).toHaveText(
    "Held: ₦9,000 — paid to Test Bank ····6789 24 hours after the event",
  );
  await axe(page);

  // Not yet over: the job pays nothing.
  await runJob(request);
  expect(await payoutOf(event.id)).toBeNull();

  await ended(event.id);
  const reference = `amor_payout_${event.id}`;
  await expect(async () => {
    await runJob(request);
    await page.goto(`${APP}/studio`);
    await expect(line).toHaveText(/^Paid out on \w{3} \d{1,2} \w{3}$/, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  // From Amor's balance to the organiser's recipient: their 90% of both tickets.
  expect(await fakePaystackTransfer(reference)).toMatchObject({
    amount: 900_000,
    recipient: `RCP_test_${organiser.slice(0, 8)}`,
    source: "balance",
    reason: P.transferReason,
    status: "success",
    posts: 1,
  });
  expect(await payoutOf(event.id)).toMatchObject({ status: "sent", amount_kobo: 900_000 });
  // It took place: it can't be cancelled any more.
  await expect(
    card(page, name).getByRole("button", { name: app.organise.cancel, exact: true }),
  ).toHaveCount(0);
  await axe(page);

  // The job runs again: nothing is sent twice.
  await runJob(request);
  expect((await fakePaystackTransfer(reference))!.posts).toBe(1);
});

test("a failed payout says so, and staff see it once its tries are used up", async ({
  browser,
  page,
  request,
}) => {
  const { name, event, organisation } = await organiserWithSales(
    page,
    (id) => `RCP_fail_${id.slice(0, 8)}`,
  );
  await ended(event.id);
  const line = card(page, name).getByTestId("event-payout");
  await expect(async () => {
    await runJob(request);
    await page.goto(`${APP}/studio`);
    await expect(line).toHaveText(P.payoutFailed, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  expect(await payoutOf(event.id)).toMatchObject({ status: "failed", attempts: 1 });
  await axe(page);

  // Retried an hour apart, at most 3 tries; then a person looks.
  await exhaustPayout(event.id);
  const staff = await (await browser.newContext()).newPage();
  const adminEmail = newEmail("payout-admin");
  await signIn(staff, adminEmail);
  await makeStaff(adminEmail, "admin");
  await staff.goto(`${APP}/moderation/organisers`);
  const problems = staff.getByRole("region", { name: G.payouts.title });
  const row = problems.getByTestId("payout-problem").filter({ hasText: name });
  await expect(row).toContainText(organisation);
  await expect(row).toContainText("₦9,000");
  await expect(row).toContainText(`amor_payout_${event.id}`);
  await expect(row).toContainText(G.payouts.status.failed);
  await expect(staff.locator("body")).not.toContainText(/RCP_fail|6789/);
  await axe(staff);
  await staff.context().close();
});

test("an organiser who hasn't confirmed their account is asked to, and nothing is paid until they do", async ({
  browser,
  page,
  request,
}) => {
  const { name, event } = await organiserWithSales(page);
  await page.goto(`${APP}/studio`);
  await expect(card(page, name).getByTestId("event-payout")).toHaveText(
    P.heldConfirm.replace("{amount}", "₦9,000"),
  );
  await expect(page.getByText(P.needsConfirm, { exact: true })).toBeVisible();
  await axe(page);
  await ended(event.id);
  await runJob(request);
  expect(await payoutOf(event.id)).toBeNull();

  // Staff see the money waiting, and why.
  const staff = await (await browser.newContext()).newPage();
  const adminEmail = newEmail("payout-admin2");
  await signIn(staff, adminEmail);
  await makeStaff(adminEmail, "admin");
  await staff.goto(`${APP}/moderation/organisers`);
  const row = staff
    .getByRole("region", { name: G.payouts.title })
    .getByTestId("payout-problem")
    .filter({ hasText: name });
  await expect(row).toContainText(G.payouts.status.waiting);
  await expect(row).toContainText(G.payouts.reasons.no_account);
  await expect(row).toContainText("₦9,000");
  await axe(staff);
  await staff.context().close();
});
