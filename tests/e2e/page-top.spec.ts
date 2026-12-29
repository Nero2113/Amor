import { expect, test } from "@playwright/test";
import { APP } from "./support/sign-in";

// The tab layout centres its content, so a page with little on it must still start at the top
// (Purchases and What's on once floated halfway down the screen when empty).
for (const route of ["/settings/purchases", "/events", "/settings", "/dates"]) {
  test(`${route}: the heading sits at the top, even with little on the page`, async ({ page }) => {
    await page.goto(APP + route);
    const box = await page.getByRole("heading", { level: 1 }).first().boundingBox();
    expect(box!.y).toBeLessThan(200);
  });
}
