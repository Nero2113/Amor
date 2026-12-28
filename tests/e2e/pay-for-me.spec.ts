import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  createMember,
  expirePayRequest,
  fakePaystackRecord,
  hasDataApi,
  makeMatch,
  makeMixer,
  makeOrganiserOf,
  makeTicketedEvent,
  pushLogFor,
  savePayouts,
} from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const F = app.payForMe;
const B = app.events.buy;
const M = app.mixers;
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

/** A signed-in member with a finished profile; returns their id. */
async function member(page: Page, firstName: string) {
  const email = newEmail(firstName.toLowerCase());
  await signIn(page, email);
  return activateProfile(email, { firstName, area: "Yaba" });
}

/** Someone else, in a browser of their own the same size (signed out unless they sign in). */
async function stranger(browser: Browser, page: Page) {
  const ctx = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  return ctx.newPage();
}

async function ticketedEvent(name: string) {
  const organiser = await createMember({ firstName: "Organiser", area: "Ikoyi" });
  await makeOrganiserOf(organiser, "Test Events");
  await savePayouts(organiser);
  return { organiser, ...(await makeTicketedEvent(organiser, name)) };
}

/** The payer on the link page: safety line, email, (stand-in) Paystack, and back. Returns the reference. */
async function payOnLink(payer: Page, firstName: string, total: string) {
  await expect(
    payer.getByRole("heading", { name: F.page.title.replace("{name}", firstName), level: 1 }),
  ).toBeVisible();
  await expect(payer.getByTestId("pay-safety")).toHaveText(
    F.safety.replaceAll("{name}", firstName),
  );
  // Never the member's photos (the page has no pictures at all).
  await expect(payer.locator("main img")).toHaveCount(0);
  await axe(payer);
  await payer.getByLabel(F.page.email).fill("not-an-email");
  await payer.getByRole("button", { name: F.page.pay.replace("{amount}", total) }).click();
  await expect(payer.getByText(F.page.badEmail)).toBeVisible();
  await payer.getByLabel(F.page.email).fill("payer@example.test");
  await payer.getByRole("button", { name: F.page.pay.replace("{amount}", total) }).click();
  await expect(payer).toHaveURL(/127\.0\.0\.1:4010\/checkout\//);
  const reference = payer.url().split("/checkout/")[1]!;
  await payer.getByRole("button", { name: "Pay (test)" }).click();
  await expect(payer).toHaveURL(/\/pay\/[0-9a-f]{64}\?paid=1$/);
  await expect(payer.getByRole("heading", { name: F.page.paid })).toBeVisible({ timeout: 20_000 });
  await expect(payer.getByText(F.page.paidBody.replace("{name}", firstName))).toBeVisible();
  await axe(payer);
  return reference;
}

test("a member shares a Pay for me link; someone signed out pays; the ticket is the member's", async ({
  page,
  browser,
}) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Pay Night ${tag}`;
  const event = await ticketedEvent(name);
  const first = `Ada${tag}`;
  await member(page, first);

  await page.goto(`${APP}/events/${event.id}`);
  await page
    .getByRole("radiogroup", { name: B.pick })
    .getByRole("radio", { name: /Standard/ })
    .check();
  await page.getByRole("button", { name: F.button }).click();
  const panel = page.getByTestId("pay-for-me");
  await expect(panel).toContainText(
    F.waiting.replace("{amount}", "₦5,177.67").replace("{ticket}", "Standard"),
  );
  await expect(panel.getByRole("link", { name: F.whatsapp })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/\?text=/,
  );
  await axe(page);
  const link = (await page.getByTestId("pay-link").textContent())!.trim();
  expect(link).toMatch(/\/pay\/[0-9a-f]{64}$/);
  // The place is held: the member can't buy it again meanwhile, even after a reload.
  await page.reload();
  await expect(page.getByTestId("pay-for-me")).toBeVisible();
  await expect(page.getByRole("button", { name: B.continue })).toHaveCount(0);

  const payer = await stranger(browser, page);
  await payer.goto(link);
  const reference = await payOnLink(payer, first, "₦5,177.67");
  // Paid through the organiser's split, like any ticket.
  expect(await fakePaystackRecord(reference)).toMatchObject({
    amount: 517_767,
    subaccount: `ACCT_test_${event.organiser.slice(0, 8)}`,
    transaction_charge: 50_000 + 17_767,
    bearer: "account",
  });

  // The ticket (with its QR) is the member's.
  await page.goto(`${APP}/events/${event.id}`);
  const ticket = page.getByTestId("ticket");
  await expect(ticket).toBeVisible();
  await expect(ticket).toContainText("Standard");
  await expect(ticket.getByRole("img", { name: M.showAtDoor })).toBeVisible();
  await axe(page);

  // The link takes no more money.
  await payer.goto(link);
  await expect(payer.getByRole("heading", { name: F.page.paid })).toBeVisible();
  await expect(payer.getByLabel(F.page.email)).toHaveCount(0);
});

test("a member sends a Mixer request to a match; the match pays from the chat card", async ({
  page,
  browser,
}) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const mixerId = await makeMixer(`Pay Mixer ${tag}`);
  const first = `Chi${tag}`;
  const chi = await member(page, first);
  const friend = await stranger(browser, page);
  const bolaName = `Bola${tag}`;
  const bola = await member(friend, bolaName);
  const matchId = await makeMatch(chi, bola);

  await page.goto(`${APP}/mixers/${mixerId}`);
  const standard = page.getByTestId("class").filter({ hasText: "Standard" });
  await standard.getByRole("button", { name: F.button }).click();
  const panel = page.getByTestId("pay-for-me");
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: F.sendToMatch }).click();
  await panel.getByLabel(F.pickMatch).selectOption({ label: bolaName });
  await panel.getByRole("button", { name: F.send, exact: true }).click();
  await expect(panel).toContainText(F.sentTo.replace("{name}", bolaName));
  await axe(page);
  await expect
    .poll(async () => (await pushLogFor(bola)).map((p) => p.kind))
    .toContain("pay_request");

  // Chi sees the request in the chat as theirs.
  await page.goto(`${APP}/chats/${matchId}`);
  await expect(page.getByTestId("pay-request-card")).toContainText(
    F.card.mine.replace("{name}", first),
  );

  // Bola sees a card with the safety line, and pays for Chi.
  await friend.goto(`${APP}/chats/${matchId}`);
  const card = friend.getByTestId("pay-request-card");
  await expect(card).toContainText(F.card.theirs.replace("{name}", first));
  await expect(card).toContainText(F.safety.replaceAll("{name}", first));
  await expect(card.getByRole("button", { name: app.safety.menu })).toBeVisible();
  await axe(friend);
  await card.getByRole("link", { name: F.card.pay.replace("{name}", first) }).click();
  await expect(friend).toHaveURL(/\/pay\/[0-9a-f]{64}$/);
  const reference = await payOnLink(friend, first, "₦10,253.81");
  // A Mixer is Amor's own: no split.
  expect((await fakePaystackRecord(reference)).subaccount).toBeNull();

  await page.goto(`${APP}/mixers/${mixerId}`);
  const ticket = page.getByTestId("ticket");
  await expect(ticket).toBeVisible();
  await expect(ticket).toContainText("Standard");
  await page.goto(`${APP}/chats/${matchId}`);
  await expect(page.getByTestId("pay-request-card")).toContainText(F.card.paidMine);
});

test("a cancelled or expired request's link says it has ended", async ({ page, browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const event = await ticketedEvent(`Ended Night ${tag}`);
  await member(page, `Emeka${tag}`);
  const ask = async () => {
    await page.goto(`${APP}/events/${event.id}`);
    await page
      .getByRole("radiogroup", { name: B.pick })
      .getByRole("radio", { name: /Standard/ })
      .check();
    await page.getByRole("button", { name: F.button }).click();
    return (await page.getByTestId("pay-link").textContent())!.trim();
  };
  const payer = await stranger(browser, page);

  // Cancelled: the place is released and the member can buy or ask again.
  const cancelled = await ask();
  await page.getByRole("button", { name: F.cancel }).click();
  await expect(page.getByRole("button", { name: B.continue })).toBeVisible();
  await payer.goto(cancelled);
  await expect(payer.getByRole("heading", { name: F.page.ended })).toBeVisible();

  // Expired: 24 hours went by.
  const expired = await ask();
  await expirePayRequest(expired.split("/pay/")[1]!);
  await payer.goto(expired);
  await expect(payer.getByRole("heading", { name: F.page.ended })).toBeVisible();
  await expect(payer.getByLabel(F.page.email)).toHaveCount(0);
  await axe(payer);

  // A link that never existed looks the same.
  await payer.goto(`${APP}/pay/${"0".repeat(64)}`);
  await expect(payer.getByRole("heading", { name: F.page.ended })).toBeVisible();
});
