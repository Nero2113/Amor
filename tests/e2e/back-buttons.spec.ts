import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const back = (page: import("@playwright/test").Page) =>
  page.getByRole("main").getByRole("link", { name: app.nav.back, exact: true });

test("inner pages have a back arrow; the main tabs don't (preview)", async ({ page }) => {
  await page.goto(`${APP}/dates/sample`);
  await expect(back(page)).toHaveAttribute("href", "/dates");
  await page.goto(`${APP}/profile/traits/sample`);
  await expect(back(page)).toHaveAttribute("href", "/profile/traits");
  await page.goto(`${APP}/dates`);
  await expect(back(page)).toHaveCount(0);
});

test("the back arrow returns to where you came from (preview)", async ({ page }) => {
  await page.goto(`${APP}/profile/sample`);
  await page.goto(`${APP}/profile/traits/sample`);
  await back(page).click();
  await expect(page).toHaveURL(`${APP}/profile/sample`);
});

test("the organiser and venue pages have a back arrow too (preview)", async ({ page }) => {
  for (const path of ["/organise/sample", "/venues/sample"]) {
    await page.goto(`${APP}${path}`);
    await expect(
      page.getByRole("banner").getByRole("link", { name: app.nav.back, exact: true }),
    ).toHaveAttribute("href", "/settings");
  }
});
