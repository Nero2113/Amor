import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const T = app.dates;

test("planning a date goes step by step: spot, then times, with the map showing its pins (preview)", async ({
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
  await expect(sheet.getByRole("tab", { name: /3.*Times/ })).toBeVisible();
  // The map has a real size and Amor's pins.
  await sheet.getByRole("tab", { name: /Map/ }).click();
  const map = sheet.getByTestId("spot-map");
  expect((await map.boundingBox())!.height).toBeGreaterThan(200);
  await expect(map.getByTestId("spot-pin").first()).toBeVisible();
  // Choosing a spot moves on to the times, and the footer sums it up.
  await sheet.getByRole("tab", { name: /Spots/ }).click();
  const first = sheet.getByTestId("spot").first();
  await first.getByRole("button", { name: new RegExp(T.choose.replace("{spot}", ".*")) }).click();
  await expect(sheet.getByRole("tab", { name: /Times/ })).toHaveAttribute("aria-selected", "true");
  await expect(sheet.getByTestId("plan-summary")).toContainText("Suya Spot");
  await page.screenshot({ path: `screenshots/plan-steps-${testInfo.project.name}.png` });
});
