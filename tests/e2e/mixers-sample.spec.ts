import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const M = app.mixers;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test("What's on leads with the Amor Mixer (preview)", async ({ page }) => {
  await page.goto(`${APP}/events/sample`);
  const first = page.getByTestId("mixer").first();
  await expect(first).toContainText(M.badge);
  await expect(first.getByRole("link", { name: /December Mixer/ })).toHaveAttribute(
    "href",
    "/mixers/sample",
  );
});

test("a mixer's classes: price plus fee, buy or join the waitlist (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/mixers/sample`);
  const standard = page.getByTestId("class").filter({ hasText: "Standard" });
  const vip = page.getByTestId("class").filter({ hasText: "VIP" });
  await expect(standard).toContainText(
    M.priceWithFee.replace("{price}", "₦10,000").replace("{fee}", "₦253.81"),
  );
  await expect(vip).toContainText("Reserved seating");
  await page.screenshot({ path: `screenshots/mixer-${testInfo.project.name}.png`, fullPage: true });
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await vip.getByRole("button", { name: M.join }).click();
  await expect(vip).toContainText(M.waiting);
  await standard.getByRole("button", { name: M.buy }).click();
  // The preview's "Paystack" sends you straight back as if you'd paid.
  await expect(page.getByText(M.confirming)).toBeVisible();
  await expect(page.getByTestId("ticket")).toBeVisible({ timeout: 10_000 });
});

test("the ticket: QR code, perks, and VIP visibility off by default (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/mixers/sample?paid=amor_sample`);
  await expect(page.getByText(M.confirming)).toBeVisible();
  const ticket = page.getByTestId("ticket");
  await expect(ticket).toBeVisible({ timeout: 10_000 });
  await expect(ticket.locator("svg")).toBeVisible();
  await expect(ticket).toContainText("Entry and name tag");
  await expect(page.getByRole("switch", { name: M.showToVip })).not.toBeChecked();
  await page.screenshot({
    path: `screenshots/mixer-ticket-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
});

test("VIP: who's coming, up to 3 requests, and answering one (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/mixers/sample?as=vip`);
  const guests = page.getByTestId("guest");
  await expect(guests).toHaveCount(5);
  for (const name of ["Bisi", "Bose", "Bukky"])
    await guests
      .filter({ hasText: name })
      .getByRole("button", { name: M.vip.ask.replace("{name}", name) })
      .click();
  const fourth = guests
    .filter({ hasText: "Bunmi" })
    .getByRole("button", { name: M.vip.ask.replace("{name}", "Bunmi") });
  await expect(fourth).toBeDisabled();
  await expect(page.getByText(M.vip.limitNote)).toBeVisible();
  await expect(guests.filter({ hasText: "Bisi" })).toContainText(M.vip.asked);
  const request = page.getByTestId("sit-request").first();
  await request.getByRole("button", { name: M.vip.yes }).click();
  await expect(request).toContainText(M.vip.saidYes);
  await page.screenshot({
    path: `screenshots/mixer-vip-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
});

test("a changed date offers a refund until its deadline (preview)", async ({ page }) => {
  await page.goto(`${APP}/mixers/sample?as=vip&changed=1`);
  const banner = page.getByTestId("changed");
  await expect(banner).toContainText(M.changed.title);
  await banner.getByRole("button", { name: M.changed.refund }).click();
  await expect(banner).toContainText(M.changed.requested);
});

test("Purchases show price, fee, total and Paystack's reference (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/settings/purchases/sample`);
  const row = page.getByTestId("purchase").first();
  await expect(row).toContainText("₦10,000");
  await expect(row).toContainText("₦253.81");
  await expect(row).toContainText("₦10,253.81");
  await expect(row).toContainText("amor_");
  await expect(
    page.getByTestId("purchase").filter({ hasText: app.settings.purchases.status.refunded }),
  ).toHaveCount(1);
  await page.screenshot({
    path: `screenshots/purchases-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
});

test("deleting an account warns about unused tickets (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample`);
  await page.getByRole("button", { name: app.settings.delete.cta }).first().click();
  await expect(page.getByText(app.settings.delete.tickets)).toBeVisible();
});

test("a payment that arrived after the place had gone explains the refund (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/mixers/sample?paid=amor_late`);
  await expect(page.getByRole("status")).toHaveText(M.lateRefund, { timeout: 10_000 });
  await expect(page.getByTestId("ticket")).toHaveCount(0);
});

test("pictures and descriptions: a cover and one line in What's on, the full story on the mixer page (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/events/sample`);
  const card = page.getByTestId("mixer").first();
  await expect(card.getByRole("img", { name: "December Mixer" })).toBeVisible();
  await expect(card).toContainText("Rooftop drinks, small chops and good music");
  await page.goto(`${APP}/mixers/sample`);
  await expect(page.getByTestId("mixer-photo")).toHaveCount(3);
  const about = page.getByTestId("mixer-about");
  await expect(about.locator("p")).toHaveCount(2);
  await expect(about).toContainText("Dress code: smart casual.");
  await page.screenshot({
    path: `screenshots/mixer-photos-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
});
