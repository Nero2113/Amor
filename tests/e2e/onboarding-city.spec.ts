import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const S = app.onboarding.steps;
const R = S.area;
const serious = async (page: Page) => {
  // The opening splash fades out over a moment; check the page itself, not the fading title.
  await page.locator("#amor-splash").waitFor({ state: "hidden" });
  return (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
};
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const city = (page: Page, name: string) => page.getByText(name, { exact: true }).first();

test("choosing a city shows its own doodle map and areas (preview)", async ({ page }, testInfo) => {
  await page.goto(`${APP}/design/area`);
  await expect(page.getByTestId("area-map")).toHaveAttribute("data-city", "lagos");
  await city(page, "Abuja").click();
  await expect(page.getByTestId("area-map")).toHaveAttribute("data-city", "abuja");
  await page.getByTestId("area-map").getByRole("button", { name: "Wuse 2" }).click();
  await expect(page.getByText(`${R.yourArea}: Wuse 2`)).toBeVisible();
  await expect(page.getByText(R.allAreas.replace("{city}", "Abuja"))).toBeVisible();
  await expect(page.getByText("Yaba", { exact: true })).toHaveCount(0);
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.screenshot({
    path: `screenshots/area-abuja-${testInfo.project.name}.png`,
    fullPage: true,
  });

  await city(page, "Port Harcourt").click();
  await expect(page.getByTestId("area-map")).toHaveAttribute("data-city", "port-harcourt");
  await expect(page.getByText(`${R.yourArea}: …`)).toBeVisible(); // Wuse 2 isn't in Port Harcourt
  await page.getByTestId("area-map").getByRole("button", { name: "GRA", exact: true }).click();
  await expect(page.getByText(`${R.yourArea}: GRA`)).toBeVisible();
  expect(await serious(page)).toEqual([]);
  await noSideways(page);
  await page.screenshot({
    path: `screenshots/area-ph-${testInfo.project.name}.png`,
    fullPage: true,
  });

  await page.getByRole("button", { name: R.other }).click();
  await expect(page.getByLabel(R.cityLabel)).toBeVisible();
  await page.getByRole("button", { name: R.backToCities }).click();
  await expect(page.getByTestId("area-map")).toBeVisible();
});

test.describe("on real Supabase", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test.beforeEach(async () => {
    test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
  });

  test("someone in Abuja who types 'FCT' is shown Abuja's map, and joins with their area", async ({
    page,
  }) => {
    await signIn(page, newEmail("abuja"), `${APP}/sign-in`, { onboarded: false });
    await expect(page).toHaveURL(`${APP}/onboarding/consent`);
    for (const item of S.consent.items) await page.getByText(item, { exact: true }).click();
    await page.getByRole("button", { name: S.consent.cta }).click();
    await page.getByLabel(S.about.firstName).fill("Amina");
    await page.getByLabel(S.about.dob).fill("1998-05-02");
    await page.getByText(S.about.genders.woman, { exact: true }).click();
    await page.getByText(S.about.interests.men, { exact: true }).click();
    await page.getByRole("button", { name: app.onboarding.next }).click();

    await expect(page).toHaveURL(`${APP}/onboarding/area`);
    await page.getByRole("button", { name: R.other }).click();
    await page.getByLabel(R.cityLabel).fill("FCT");
    await page.getByRole("button", { name: R.join }).click();
    await expect(page.getByText(R.matched.replace("{city}", "Abuja"))).toBeVisible();
    await expect(page.getByTestId("area-map")).toHaveAttribute("data-city", "abuja");
    await page.getByTestId("area-map").getByRole("button", { name: "Wuse 2" }).click();
    await page.getByRole("button", { name: app.onboarding.next }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/verify`);

    // Back on the area step, Abuja and Wuse 2 are what was saved.
    await page.goto(`${APP}/onboarding/area`);
    await expect(page.getByTestId("area-map")).toHaveAttribute("data-city", "abuja");
    await expect(page.getByText(`${R.yourArea}: Wuse 2`)).toBeVisible();
  });
});

test("someone joining from the waitlist only sees the cities they can join (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/design/area?cities=lagos,abuja`);
  await expect(page.getByText("Abuja", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Port Harcourt", { exact: true })).toHaveCount(0);
});

test("typing in the area search narrows the list to matching areas (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/area?city=abuja`);
  const search = page.getByRole("searchbox", { name: R.search.replace("{city}", "Abuja") });
  await search.fill("wu");
  const areas = page.getByRole("group", { name: R.allAreas.replace("{city}", "Abuja") });
  await expect(areas.getByText("Wuse", { exact: true })).toBeVisible();
  await expect(areas.getByText("Wuse 2", { exact: true })).toBeVisible();
  await expect(areas.getByText("Garki", { exact: true })).toHaveCount(0);
  await search.fill("zzz");
  await expect(page.getByText(R.noMatch)).toBeVisible();
});
