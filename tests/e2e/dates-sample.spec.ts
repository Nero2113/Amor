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
