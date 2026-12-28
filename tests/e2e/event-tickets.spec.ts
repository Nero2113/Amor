import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  cancelEvent,
  createMember,
  fakePaystackRecord,
  hasDataApi,
  makeOrganiserOf,
  makeTicketedEvent,
  savePayouts,
  setEventTimes,
  ticketSoldTo,
} from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const B = app.events.buy;
const M = app.mixers;
const P = app.settings.purchases;
const HOUR = 3600_000;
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

/** An approved organiser with payouts, and their event sold on Amor (Standard, VIP, LAGOS20). */
async function ticketedEvent(name: string) {
  const organiser = await createMember({ firstName: "Organiser", area: "Ikoyi" });
  await makeOrganiserOf(organiser, "Test Events");
  await savePayouts(organiser);
  return { organiser, ...(await makeTicketedEvent(organiser, name)) };
}

test("a member buys an organiser's ticket with a promo code and gets a QR ticket", async ({
  page,
  request,
}) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Ticket Night ${tag}`;
  const event = await ticketedEvent(name);
  // Someone already has the only VIP place.
  await ticketSoldTo(event.id, event.vip, await createMember({ firstName: "Bola", area: "Yaba" }));

  const email = newEmail(`ada${tag}`);
  await signIn(page, email);
  await activateProfile(email, { firstName: `Ada${tag}`, area: "Yaba" });

  // What's on sends people to the event's own page to get tickets.
  await page.goto(`${APP}/events`);
  const card = page.getByTestId("event").filter({ hasText: name });
  await card.getByRole("link", { name: B.getTickets }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${event.id}$`));
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

  const tickets = page.getByRole("radiogroup", { name: B.pick });
  await expect(tickets.getByRole("radio", { name: /VIP/ })).toBeDisabled();
  await expect(page.getByTestId("ticket-type").filter({ hasText: "VIP" })).toContainText(B.soldOut);
  await expect(page.getByTestId("ticket-type").filter({ hasText: "Standard" })).toContainText(
    M.priceWithFee.replace("{price}", "₦5,000").replace("{fee}", "₦177.67"),
  );
  await axe(page);

  // A wrong code is said plainly and nothing is held.
  await tickets.getByRole("radio", { name: /Standard/ }).check();
  await page.getByLabel(B.promo).fill("nope1");
  await page.getByRole("button", { name: B.continue }).click();
  await expect(page.getByText(B.promoWrong)).toBeVisible();

  // LAGOS20: ₦4,000 for the ticket, Paystack's fee on its own line.
  await page.getByLabel(B.promo).fill("lagos20");
  await page.getByRole("button", { name: B.continue }).click();
  const order = page.getByTestId("order");
  await expect(order).toContainText(B.ticket);
  await expect(order).toContainText("₦4,000");
  await expect(order).toContainText(B.fee);
  await expect(order).toContainText("₦162.44");
  await expect(order).toContainText("₦4,162.44");
  await axe(page);
  await order.getByRole("button", { name: B.pay.replace("{amount}", "₦4,162.44") }).click();

  await expect(page).toHaveURL(/127\.0\.0\.1:4010\/checkout\//);
  const reference = page.url().split("/checkout/")[1]!;
  // Paystack splits it: the organiser's subaccount, Amor's 10% plus the fee line, Amor bears Paystack's fee.
  const sent = await fakePaystackRecord(reference);
  expect(sent).toMatchObject({
    amount: 416_244,
    subaccount: `ACCT_test_${event.organiser.slice(0, 8)}`,
    transaction_charge: 40_000 + 16_244,
    bearer: "account",
  });
  await page.getByRole("button", { name: "Pay (test)" }).click();
  await expect(page).toHaveURL(new RegExp(`/events/${event.id}\\?paid=amor_`));
  const ticket = page.getByTestId("ticket");
  await expect(ticket).toBeVisible({ timeout: 20_000 });
  await expect(ticket).toContainText("Standard");
  await expect(ticket).toContainText(name);
  await expect(ticket.getByRole("img", { name: M.showAtDoor })).toBeVisible();
  await expect(ticket.locator("svg")).toBeVisible();
  await expect(ticket.getByTestId("ticket-code")).toHaveText(/^[0-9A-F]{4} [0-9A-F]{4}$/);
  await axe(page);

  // Purchases: the ticket (with its QR) and the receipt.
  await page.goto(`${APP}/settings/purchases`);
  await expect(page.getByTestId("ticket").filter({ hasText: name })).toBeVisible();
  const receipt = page.getByTestId("purchase").filter({ hasText: name });
  await expect(receipt).toContainText("Standard");
  await expect(receipt).toContainText("₦4,000");
  await expect(receipt).toContainText("₦162.44");
  await expect(receipt).toContainText("₦4,162.44");
  await expect(receipt).toContainText(reference);
  await expect(receipt).toContainText(P.status.paid);
  await axe(page);

  // The organiser cancels: the whole payment goes back (Paystack takes it from both shares).
  await cancelEvent(event.id);
  await expect(async () => {
    // Straight to the server with the app's host (as Paystack's webhooks are sent), wherever *.localhost resolves.
    const job = await request.post("http://127.0.0.1:3000/api/jobs/mixers", {
      headers: { host: "app.localhost:3000", authorization: `Bearer ${TEST_CRON_SECRET}` },
    });
    expect(job.ok()).toBe(true);
    await page.goto(`${APP}/settings/purchases`);
    await expect(page.getByTestId("purchase").filter({ hasText: name })).toContainText(
      P.status.refunded,
      { timeout: 2000 },
    );
  }).toPass({ timeout: 30_000 });
  // No amount sent: Paystack refunds the whole transaction.
  expect((await fakePaystackRecord(reference)).refunds).toEqual([{ amount: null }]);
});

test("once the event has started, sales have closed", async ({ page }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Started Night ${tag}`;
  const event = await ticketedEvent(name);
  await setEventTimes(event.id, new Date(Date.now() - HOUR), new Date(Date.now() + 2 * HOUR));

  const email = newEmail(`chi${tag}`);
  await signIn(page, email);
  await activateProfile(email, { firstName: `Chi${tag}`, area: "Yaba" });

  await page.goto(`${APP}/events`);
  const card = page.getByTestId("event").filter({ hasText: name });
  await expect(card).toContainText(B.closed);
  await expect(card.getByRole("link", { name: B.getTickets })).toHaveCount(0);

  await page.goto(`${APP}/events/${event.id}`);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  await expect(page.getByText(B.closed)).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: B.pick })).toHaveCount(0);
  await expect(page.getByRole("button", { name: B.continue })).toHaveCount(0);
  await axe(page);
});
