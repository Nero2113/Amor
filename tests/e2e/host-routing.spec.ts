import { expect, test } from "@playwright/test";
import site from "../../src/content/site.json";

const SITE = "http://localhost:3000";
const APP = "http://app.localhost:3000";

test.describe("host routing", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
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
    await page.goto(`${SITE}/app/sign-in`);
    expect(page.url()).toBe(`${APP}/sign-in`);
  });
});

test.describe("host routing redirect", () => {
  test("uses a temporary redirect and keeps the query string", async ({ request }) => {
    const res = await request.get("http://localhost:3000/app/discover?ref=ig", { maxRedirects: 0 });
    expect(res.status()).toBe(307); // not 308: browsers cache permanent redirects forever
    expect(res.headers()["location"]).toBe("http://app.localhost:3000/discover?ref=ig");
  });
});
