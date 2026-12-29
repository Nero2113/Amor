import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const P = app.superPack;
const D = app.discover.deck;

test("Extra Super Likes on the Plus page: price with the fee, until Sunday, buy (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/plus/sample`);
  const card = page.getByRole("region", { name: P.title });
  await expect(card).toContainText("₦5,000");
  await expect(card).toContainText(P.until);
  await expect(card.getByRole("button", { name: P.buy })).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
});

test("back from Paystack, the extras are ready and counted (preview)", async ({ page }) => {
  await page.goto(`${APP}/plus/sample?pack=amor_00000000000000000000000000000001&extra=10`);
  const card = page.getByRole("region", { name: P.title });
  await expect(card).toContainText(P.ready);
  await expect(card).toContainText(P.left.replace("{n}", "10"));
  await expect(card.getByRole("button", { name: P.buyAgain })).toBeVisible();
});

test("out of Super Likes on Discover: a way to get more (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(async () => {
    await page.getByRole("button", { name: D.superLikeName.replace("{name}", "Chioma") }).click();
    await expect(top).toContainText("Tolu", { timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: D.superLikeName.replace("{name}", "Tolu") }).click();
  await expect(page.getByRole("status").filter({ hasText: D.superLimit })).toBeVisible();
  await expect(page.getByRole("link", { name: D.getMoreSuper })).toHaveAttribute(
    "href",
    "/plus?from=super#super-likes",
  );
});
