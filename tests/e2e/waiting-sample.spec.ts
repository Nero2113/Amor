import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const W = app.cities.waiting;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test("a member in a city that hasn't opened sees the waiting card, not the deck (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/discover/sample?waiting=abuja`);
  const card = page.getByTestId("city-waiting");
  await expect(
    card.getByRole("heading", { name: W.title.replace("{city}", "Abuja") }),
  ).toBeVisible();
  await expect(card.getByText(W.count.replace("{n}", "214"))).toBeVisible();
  await expect(
    card.getByRole("button", { name: W.invite.replace("{city}", "Abuja") }),
  ).toBeVisible();
  await expect(card.getByRole("link", { name: W.profile })).toHaveAttribute("href", "/profile");
  await expect(page.getByTestId("deck-card")).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.screenshot({
    path: `screenshots/waiting-${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test("someone on the 'Somewhere else' list whose city is now on Amor is asked to pick their area (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/discover/sample?waiting=elsewhere&typed=port-harcourt`);
  const pick = page.getByRole("link", { name: W.pickArea.replace("{city}", "Port Harcourt") });
  await expect(pick).toHaveAttribute("href", "/city");
  await expect(page.getByText(W.count.replace("{n}", "214"))).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
});

test("someone waiting who holds a mixer ticket can still open it (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample?waiting=abuja&ticket=1`);
  const card = page.getByTestId("city-waiting");
  await expect(card.getByRole("heading", { name: W.tickets })).toBeVisible();
  await expect(card.getByRole("link", { name: /December Mixer/ })).toHaveAttribute(
    "href",
    "/mixers/00000000-0000-0000-0000-00000000cc01",
  );
  expect(await serious(page)).toEqual([]);
});
