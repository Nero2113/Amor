import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const T = app.datesTab;
const serious = async (page: import("@playwright/test").Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);

test("Dates is its own tab, between Likes and Chats", async ({ page }) => {
  await page.goto(`${APP}/dates/sample`);
  const nav = page.getByRole("navigation", { name: "Main" });
  const labels = await nav.getByRole("link").filter({ hasNotText: /^$/ }).allInnerTexts();
  expect(labels.map((l) => l.trim()).filter((l) => app.tabs.some((t) => t.label === l))).toEqual([
    "Discover",
    "Likes",
    "Dates",
    "Chats",
    "Profile",
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the Dates tab: your dates, plan a date with a match, and mixers & events (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/dates/sample`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(T.title);
  const mine = page.getByRole("region", { name: T.yours });
  await expect(mine.getByRole("link", { name: /Chioma/ })).toHaveAttribute("href", /\/chats\//);
  const plan = page.getByRole("region", { name: T.plan });
  await expect(plan.getByRole("link", { name: /Tolu/ })).toHaveAttribute(
    "href",
    "/chats/sample-chat?plan=1",
  );
  const mixers = page.getByRole("region", { name: T.mixers });
  await expect(mixers.getByText("Amor Mixer").first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `screenshots/dates-tab-${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test("opening a chat from Plan a date opens the plan sheet straight away (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/chats/sample-chat?plan=1`);
  await expect(
    page.getByRole("dialog", { name: app.dates.sheetTitle.replace("{name}", "Tolu") }),
  ).toBeVisible();
});
