import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const isMobile = (name: string) => name.startsWith("mobile");

test("the Amor logo is a button home (Discover), on phones and on PC (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/settings/sample`);
  const home = page.getByRole("link", { name: app.nav.home });
  await expect(home).toHaveCount(1); // the visible one (phone bar or PC side menu)
  await expect(home).toHaveAttribute("href", "/discover");
  await home.click();
  await expect(page).toHaveURL(/\/discover/);
  void isMobile(testInfo.project.name);
});

test("Amor Plus uses its own sparkle doodle, not an emoji (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample`);
  const plus = page.locator("a[data-quick][href^='/plus']").filter({ visible: true });
  await expect(plus).toHaveCount(1);
  await expect(plus.getByTestId("plus-doodle")).toBeVisible();
  await expect(plus).not.toContainText("✨");
});
