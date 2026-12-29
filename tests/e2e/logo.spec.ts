import { expect, test } from "@playwright/test";

const SITE = "http://localhost:3000";
const APP = "http://app.localhost:3000";

test("the website header and footer carry the heart pin logo", async ({ page }) => {
  await page.goto(`${SITE}/`);
  const home = page.getByRole("link", { name: "Amor home" });
  await expect(home.getByTestId("logo-pin")).toBeVisible();
  await expect(page.locator("footer").getByTestId("logo-pin")).toBeVisible();
});

test("the app's header carries the heart pin logo (preview)", async ({ page, isMobile }) => {
  await page.goto(`${APP}/discover/sample`);
  // Phones show it in the top bar, computers in the sidebar.
  const where = isMobile
    ? page.locator("header").first()
    : page.getByRole("link", { name: "Amor home" });
  await expect(where.getByTestId("logo-pin").first()).toBeVisible();
});
