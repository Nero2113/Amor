import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const T = app.dates;

test("planning a date goes step by step: spots, then times, and no map (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-plan`);
  const sheet = page.getByRole("dialog", { name: T.sheetTitle.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: T.planButton }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  // Numbered steps.
  await expect(sheet.getByRole("tab", { name: /1.*Spots/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(sheet.getByRole("tab", { name: /2.*Times/ })).toBeVisible();
  // Just two steps: the map is gone (and with it the map tiles).
  await expect(sheet.getByRole("tab")).toHaveCount(2);
  await expect(sheet.getByTestId("spot-map")).toHaveCount(0);
  // Choosing a spot moves on to the times, and the footer sums it up.
  const first = sheet.getByTestId("spot").first();
  await first.getByRole("button", { name: new RegExp(T.choose.replace("{spot}", ".*")) }).click();
  await expect(sheet.getByRole("tab", { name: /Times/ })).toHaveAttribute("aria-selected", "true");
  await expect(sheet.getByTestId("plan-summary")).toContainText("Suya Spot");
  await page.screenshot({ path: `screenshots/plan-steps-${testInfo.project.name}.png` });
});
