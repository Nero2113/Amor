import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";

test("the app's browser tab shows the Amor icon (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample`);
  await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute(
    "href",
    /\/icons\/192\.png/,
  );
});

test("Amor Plus and Settings are one tap away on every app screen (preview)", async ({
  page,
  isMobile,
}) => {
  for (const path of ["/discover/sample", "/likes/sample", "/profile/sample"]) {
    await page.goto(`${APP}${path}`);
    const bar = isMobile
      ? page.getByRole("banner")
      : page.getByRole("navigation", { name: "Main" }).last();
    await expect(bar.getByRole("link", { name: app.nav.plus })).toHaveAttribute(
      "href",
      "/plus?from=nav",
    );
    await expect(bar.getByRole("link", { name: app.nav.settings })).toHaveAttribute(
      "href",
      "/settings",
    );
  }
});
