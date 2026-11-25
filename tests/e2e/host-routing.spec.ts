import { expect, test } from "@playwright/test";
import site from "../../src/content/site.json";

const SITE = "http://localhost:3000";
const APP = "http://app.localhost:3000";

test.describe("host routing", () => {
  test("the website host serves the website", async ({ page }) => {
    await page.goto(`${SITE}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      site.home.title.replace("\n", " "),
    );
  });

  test("the app host serves the app", async ({ page }) => {
    await page.goto(`${APP}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome to Amor");
  });

  test("app paths on the website host redirect to the app host", async ({ page }) => {
    await page.goto(`${SITE}/app/discover`);
    expect(page.url()).toBe(`${APP}/discover`);
  });
});
