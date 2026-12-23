import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const T = app.dates;

test("plan a date from a chat: suggested spots and up to 3 times (preview, no server calls)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/chats/sample-plan`);
  const sheet = page.getByRole("dialog", { name: T.sheetTitle.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: T.planButton }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  const first = sheet.getByTestId("spot").first();
  await expect(first).toContainText("Suya Spot");
  await expect(first).toContainText(T.reason.replace("{love}", "Suya"));
  await expect(first).toContainText("~20 min for you · ~25 min for Chioma");
  // Each kind has its own doodle, and you can find out more about a spot.
  await expect(first.getByTestId("spot-doodle")).toHaveAttribute("data-doodle", "suya");
  await expect(sheet.getByTestId("spot").nth(3).getByTestId("spot-doodle")).toHaveAttribute(
    "data-doodle",
    "beach-umbrella",
  );
  // Hotels too, with their own doodle (owner, 2026-12-23).
  const hotel = sheet.getByTestId("spot").filter({ hasText: "Marina View Hotel" });
  await expect(hotel).toContainText(app.dates.kinds.hotel);
  await expect(hotel.getByTestId("spot-doodle")).toHaveAttribute("data-doodle", "hotel-stay");
  const look = first.getByRole("link", { name: new RegExp(T.lookUp) });
  await expect(look).toHaveAttribute(
    "href",
    "https://www.google.com/search?q=Suya+Spot+Lekki+Phase+1+Lagos",
  );
  await expect(look).toHaveAttribute("target", "_blank");
  await expect(first.getByRole("link", { name: new RegExp(T.openMaps) })).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Suya/,
  );
  await page.screenshot({ path: `screenshots/plan-sheet-${testInfo.project.name}.png` });
  // Search by name
  await sheet.getByLabel(T.searchLabel).fill("beach");
  await expect(sheet.getByTestId("spot")).toHaveCount(1);
  await expect(sheet.getByTestId("spot")).toContainText("Elegushi Beach");
  await sheet.getByRole("button", { name: T.choose.replace("{spot}", "Elegushi Beach") }).click();
  // Times: up to 3
  await sheet.getByRole("tab", { name: T.tabs.times }).click();
  await sheet.getByTestId("day").nth(1).click();
  await sheet.getByLabel(T.startLabel).selectOption({ label: "2:00pm" });
  await sheet.getByRole("button", { name: T.addTime }).click();
  await sheet.getByLabel(T.startLabel).selectOption({ label: "6:00pm" });
  await sheet.getByRole("button", { name: T.addTime }).click();
  await expect(sheet.getByTestId("chosen-time")).toHaveCount(2);
  await new AxeBuilder({ page })
    .include("dialog")
    .analyze()
    .then((r) => expect(r.violations.map((v) => v.id)).toEqual([]));
  await sheet.getByRole("button", { name: T.send.replace("{name}", "Chioma") }).click();
  await expect(sheet).toBeHidden();
  // The pinned card
  const card = page.getByTestId("date-card");
  await expect(card).toContainText("Elegushi Beach");
  await expect(card).toContainText("2:00pm");
  await expect(card).toContainText("6:00pm");
  await expect(card).toContainText(T.card.waiting.replace("{name}", "Chioma"));
  await expect(card.getByTestId("spot-doodle")).toHaveAttribute("data-doodle", "beach-umbrella");
  await expect(card.getByRole("link", { name: new RegExp(T.lookUp) })).toBeVisible();
  await page.screenshot({ path: `screenshots/date-card-proposed-${testInfo.project.name}.png` });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.waitForTimeout(300);
  expect(calls).toEqual([]);
});

test("picking a time sets the date: directions and Tell a friend (preview)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/chats/sample-date`);
  const card = page.getByTestId("date-card");
  await expect(card).toContainText(T.card.pickHint);
  const times = card.getByRole("button", { name: /pm$/ });
  await expect(times).toHaveCount(3);
  await expect(async () => {
    await times.nth(1).click();
    await expect(card).toContainText(T.card.set, { timeout: 1000 });
  }).toPass();
  await expect(card.getByRole("button", { name: /pm$/ })).toHaveCount(0);
  await expect(card.getByRole("link", { name: new RegExp(T.card.directions) })).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=6\.435/,
  );
  const tell = card.getByRole("link", { name: new RegExp(T.card.tellFriend) });
  const href = (await tell.getAttribute("href"))!;
  expect(href.startsWith("https://wa.me/?text=")).toBe(true);
  expect(decodeURIComponent(href)).toContain("Chioma");
  await expect(card).toContainText(T.card.friendNote);
  await new AxeBuilder({ page })
    .include("main")
    .analyze()
    .then((r) => expect(r.violations.map((v) => v.id)).toEqual([]));
  await page.screenshot({ path: `screenshots/date-card-set-${testInfo.project.name}.png` });
  expect(calls).toEqual([]);
});

test("the map shows date spots only, and your neighbourhoods (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-plan`);
  const sheet = page.getByRole("dialog", { name: T.sheetTitle.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: T.planButton }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(sheet.getByTestId("spot")).toHaveCount(8);
  await sheet.getByRole("tab", { name: T.tabs.map }).click();
  const pins = sheet.getByTestId("spot-pin");
  await expect(pins).toHaveCount(8);
  await expect(sheet.getByTestId("area-label")).toHaveText(["Yaba", "Lekki Phase 1"]);
  // Only spots carry a position: never a person.
  expect(await page.locator("[data-lat]").count()).toBe(8);
  await expect(sheet.getByText(/OpenStreetMap/)).toBeVisible();
  await page.screenshot({ path: `screenshots/spot-map-${testInfo.project.name}.png` });
  // Tapping a pin picks that spot and moves on to the times (step by step).
  await pins.first().click();
  await expect(sheet.getByRole("tab", { name: new RegExp(T.tabs.times) })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(sheet.getByTestId("plan-summary")).not.toContainText(T.summary.noSpot);
});

test("Home safe? after the date: Yes, or I need help with emergency numbers (preview)", async ({
  page,
}, testInfo) => {
  const H = T.homeSafe;
  await page.goto(`${APP}/chats/sample-date`);
  const banner = page.getByRole("region", { name: H.title.replace("{name}", "Chioma") });
  await expect(banner).toBeVisible();
  await page.screenshot({ path: `screenshots/home-safe-${testInfo.project.name}.png` });
  await banner.getByRole("button", { name: H.help }).click();
  const help = page.getByRole("dialog", { name: H.helpTitle });
  await expect(help).toContainText("112");
  await expect(help).toContainText("767");
  await new AxeBuilder({ page })
    .include("dialog")
    .analyze()
    .then((r) => expect(r.violations.map((v) => v.id)).toEqual([]));
  await help.getByRole("button", { name: app.discover.deck.close }).click();
  await banner.getByRole("button", { name: H.yes }).click();
  await expect(banner).toBeHidden();
});

test("a member flags a closed spot for the venue admin (preview)", async ({ page }) => {
  await page.goto(`${APP}/chats/sample-plan`);
  const sheet = page.getByRole("dialog", { name: T.sheetTitle.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: T.planButton }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  const first = sheet.getByTestId("spot").first();
  await first.getByRole("button", { name: T.flag }).click();
  await first.getByLabel(T.flagNote).fill("It closed last month");
  await first.getByRole("button", { name: T.flagSend }).click();
  await expect(first.getByRole("status")).toHaveText(T.flagged);
});
