import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const E = app.chats.emoji;

test("an emoji panel in chats: pick several, they go where the cursor is (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const box = page.getByRole("textbox").last();
  await box.fill("See you there");
  await box.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(7, 7));
  await page.getByRole("button", { name: E.open }).click();
  const panel = page.getByRole("dialog", { name: E.panel });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("tab", { name: E.groups.food_drink })).toBeVisible();
  await panel.getByRole("button", { name: "face with tears of joy" }).click();
  await panel.getByRole("searchbox", { name: E.search }).fill("red heart");
  await panel.getByRole("button", { name: "red heart", exact: true }).click();
  await expect(box).toHaveValue("See you😂❤️ there");
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  // Used ones come back first next time.
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: E.open }).click();
  await expect(page.getByRole("tab", { name: E.recent })).toHaveAttribute("aria-selected", "true");
  await expect(
    page
      .getByRole("dialog", { name: E.panel })
      .getByRole("button")
      .filter({ hasText: "❤️" })
      .first(),
  ).toBeVisible();
});
