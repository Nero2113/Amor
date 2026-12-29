import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const P = app.plus;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test("Amor Plus: the price with Paystack's fee, two ways to pay (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/plus/sample`);
  await expect(page.getByRole("heading", { level: 1, name: P.title })).toBeVisible();
  await expect(page.getByTestId("plus-price")).toHaveText(
    P.price.replace("{price}", "₦20,000").replace("{fee}", "₦406.10"),
  );
  await expect(page.getByRole("button", { name: P.auto })).toBeVisible();
  await expect(page.getByRole("button", { name: P.once })).toBeVisible();
  await expect(page.getByText(P.staysFree)).toBeVisible();
  await page.screenshot({ path: `screenshots/plus-${testInfo.project.name}.png`, fullPage: true });
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.getByRole("button", { name: P.once }).click();
  await expect(page.getByText(P.confirming)).toBeVisible();
  await expect(page.getByTestId("plus-status")).toContainText(P.activeShort, { timeout: 10_000 });
});

test("a Plus member: the card that renews, and cancelling keeps the month (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/plus/sample?as=plus`);
  const status = page.getByTestId("plus-status");
  await expect(status).toContainText("visa •••• 4081");
  await page.getByRole("button", { name: P.cancel }).click();
  await expect(page.getByText(P.cancelNote.split(" {")[0]!.replace("{date}", ""))).toBeVisible();
  await page.getByRole("button", { name: P.cancelConfirm }).click();
  await expect(status).toContainText(P.cancelled.split(".")[0]!);
});

test("a card Paystack can't reuse is explained (preview)", async ({ page }) => {
  await page.goto(`${APP}/plus/sample?as=plus&card=no`);
  await expect(page.getByTestId("plus-status")).toContainText(P.nonReusable.split(":")[0]!);
});

test("Likes you, free: a count and blank shapes, never who (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/likes/sample`);
  const likes = page.getByRole("region", { name: P.likes.title });
  await expect(likes).toContainText(P.likes.count.replace("{n}", "3"));
  await expect(likes.getByTestId("liker-locked")).toHaveCount(3);
  await expect(likes.locator("img")).toHaveCount(0);
  await expect(likes.getByRole("link", { name: P.likes.unlock })).toHaveAttribute("href", "/plus");
  await expect(page.getByRole("heading", { name: app.likes.matchesTitle })).toBeVisible();
  await page.screenshot({
    path: `screenshots/likes-free-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
});

test("Likes you with Plus: everyone, Like back or Pass (preview)", async ({ page }, testInfo) => {
  await page.goto(`${APP}/likes/sample?plus=1`);
  const likes = page.getByRole("region", { name: P.likes.title });
  const people = likes.getByTestId("liker");
  await expect(people).toHaveCount(3);
  await page.screenshot({
    path: `screenshots/likes-plus-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
  await people
    .first()
    .getByRole("button", { name: P.likes.likeBack.replace("{name}", "Bisi") })
    .click();
  await expect(likes.getByText(P.likes.matched)).toBeVisible();
  // Straight into the new chat, with their prompts ready.
  await expect(likes.getByRole("link", { name: app.discover.match.sayHi })).toHaveAttribute(
    "href",
    "/chats/sample-match?start=1",
  );
  await likes
    .getByTestId("liker")
    .filter({ hasText: "Kemi" })
    .getByRole("button", { name: P.likes.pass.replace("{name}", "Kemi") })
    .click();
  await expect(likes.getByTestId("liker").filter({ hasText: "Kemi" })).toHaveCount(0);
  await noSideways(page);
});

test("Discover with Plus: Super Likes left this week and a 30-minute Boost (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/discover/sample?plus=1`);
  await expect(page.getByText(P.superLeft.replace("{n}", "5"))).toBeVisible();
  await page.getByRole("button", { name: P.boost.button }).click();
  await expect(page.getByText(P.boost.running.replace("{min}", "30"))).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
});

test("if Likes you can't load, it says so instead of 'no likes' (preview)", async ({ page }) => {
  await page.goto(`${APP}/likes/sample?plus=1&failed=1`);
  const likes = page.getByRole("region", { name: P.likes.title });
  await expect(likes.getByRole("alert")).toHaveText(P.likes.loadError);
  await expect(likes.getByText(P.likes.none)).toHaveCount(0);
});
