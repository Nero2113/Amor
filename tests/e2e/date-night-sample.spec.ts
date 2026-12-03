import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const N = app.dates.night;
const serious = (r: { violations: { id: string; impact?: string | null }[] }) =>
  r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id);

test("Friday date night on Discover: a rounded live count (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/discover/sample?night=140`);
  await expect(page.getByTestId("date-night")).toContainText(
    N.banner.replace("{n}", "140").replace("{city}", "Lagos"),
  );
  await expect(page.getByTestId("date-night")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: `screenshots/date-night-banner-${testInfo.project.name}.png` });
  expect(serious(await new AxeBuilder({ page }).analyze())).toEqual([]);
});

test("a quiet date night shows no number; other nights show no banner (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/discover/sample?night=0`);
  await expect(page.getByTestId("date-night")).toContainText(
    N.bannerQuiet.replace("{city}", "Lagos"),
  );
  await page.goto(`${APP}/discover/sample`);
  await expect(page.getByRole("heading", { name: "Discover" })).toBeVisible();
  await expect(page.getByTestId("date-night")).toHaveCount(0);
});

test("this week's themed game in a chat, dismissible for the night (preview)", async ({
  page,
}, testInfo) => {
  // The preview's clock is Friday 11 Dec 2026, 8pm in Lagos: Foodie Friday.
  await page.goto(`${APP}/chats/sample-night`);
  const card = page.getByRole("region", { name: new RegExp(N.themes.foodie.name) });
  await expect(card).toBeVisible();
  expect(N.themes.foodie.prompts).toContain(await card.getByTestId("game-prompt").innerText());
  await card.getByRole("button", { name: app.chats.games.another }).click();
  expect(N.themes.foodie.prompts).toContain(await card.getByTestId("game-prompt").innerText());
  await page.screenshot({ path: `screenshots/date-night-chat-${testInfo.project.name}.png` });
  expect(serious(await new AxeBuilder({ page }).analyze())).toEqual([]);
  await card.getByRole("button", { name: N.notNow }).click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(page.getByRole("region", { name: new RegExp(N.themes.foodie.name) })).toHaveCount(0);
});

test("on date night a new match keeps its openers (preview)", async ({ page }) => {
  await page.goto(`${APP}/chats/sample-night?new=1`);
  await expect(page.getByText(app.chats.openers.title)).toBeVisible();
  await expect(page.getByRole("region", { name: new RegExp(N.themes.foodie.name) })).toHaveCount(0);
});
