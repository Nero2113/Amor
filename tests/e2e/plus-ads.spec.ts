import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const D = app.discover.deck;
const P = app.plus;

test("the Plus page lists every perk and highlights the one you came for (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/plus/sample?from=extend`);
  const perks = page.getByTestId("plus-perks");
  for (const p of P.perks) await expect(perks).toContainText(p);
  await expect(page.getByTestId("plus-came-for")).toContainText(P.cameFor.extend);
  await page.screenshot({
    path: `screenshots/plus-page-${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test("hitting the free rewind limit points to Amor Plus (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(top).toContainText("Chioma");
  await page.getByRole("button", { name: D.passName.replace("{name}", "Chioma") }).click();
  await expect(top).toContainText("Tolu");
  await page.getByRole("button", { name: D.rewind }).click();
  await expect(top).toContainText("Chioma");
  await page.getByRole("button", { name: D.passName.replace("{name}", "Chioma") }).click();
  await expect(top).toContainText("Tolu");
  await page.getByRole("button", { name: D.rewind }).click();
  await expect(page.getByRole("status").filter({ hasText: D.rewindLimit })).toBeVisible();
  await expect(page.getByRole("link", { name: D.seePlus })).toHaveAttribute(
    "href",
    "/plus?from=rewind",
  );
});

test("Profile shows free members what Amor Plus adds (preview)", async ({ page }) => {
  await page.goto(`${APP}/profile/sample`);
  const card = page.getByRole("region", { name: P.profileCard.title });
  await expect(card).toContainText(P.profileCard.body);
  await expect(card.getByRole("link", { name: P.profileCard.cta })).toHaveAttribute(
    "href",
    "/plus?from=profile",
  );
});

test("Settings explains read ticks are part of Amor Plus (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample`);
  await expect(page.getByRole("region", { name: app.settings.readReceipts.title })).toContainText(
    app.settings.readReceipts.plusNote,
  );
});
