import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const M = app.settings.move;
const S = app.moderation.moves;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test("a member asks to move city from Settings, and can cancel (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: M.title });
  await expect(
    card.getByText(M.current.replace("{area}", "Yaba").replace("{city}", "Lagos")),
  ).toBeVisible();
  await card.getByRole("button", { name: M.ask }).click();
  await card.getByRole("button", { name: M.send }).click();
  await expect(card.getByRole("alert")).toHaveText(M.needArea);
  await card.getByText("Abuja", { exact: true }).click();
  await card.getByLabel(M.areaLabel).selectOption({ label: "Wuse 2" });
  await card.getByLabel(M.noteLabel).fill("Moved for work");
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.screenshot({
    path: `screenshots/move-city-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await card.getByRole("button", { name: M.send }).click();
  await expect(card.getByRole("status")).toHaveText(
    M.pending.replace("{area}", "Wuse 2").replace("{city}", "Abuja"),
  );
  await card.getByRole("button", { name: M.cancel }).click();
  await expect(card.getByRole("button", { name: M.ask })).toBeVisible();
});

test("staff see move requests with what to mention, and approve or decline with a reason (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/moderation/moves/sample`);
  const first = page.getByTestId("move").filter({ hasText: "Tolu" });
  await expect(first.getByText(S.plus)).toBeVisible();
  await expect(first.getByText(S.ticketsOne)).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.screenshot({
    path: `screenshots/moves-admin-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await first.getByRole("button", { name: S.approve }).click();
  await expect(page.getByTestId("move")).toHaveCount(2);
  // Someone else already decided Femi's: it leaves the list, saying so.
  await page
    .getByTestId("move")
    .filter({ hasText: "Femi" })
    .getByRole("button", { name: S.approve })
    .click();
  await expect(page.getByRole("status")).toHaveText(S.alreadyDecided);
  await expect(page.getByTestId("move")).toHaveCount(1);
  const second = page.getByTestId("move").filter({ hasText: "Ikenna" });
  await second.getByRole("button", { name: S.decline }).click();
  await second.getByLabel(S.reasonLabel).selectOption("too_soon");
  await second.getByRole("button", { name: S.confirmDecline }).click();
  await expect(page.getByText(S.empty)).toBeVisible();
});
