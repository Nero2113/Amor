import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const I = app.settings.incognito;

test("Incognito in Settings: free members see it's part of Amor Plus (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: I.title });
  await expect(card).toContainText(I.body);
  await expect(card.getByRole("link", { name: I.getPlus })).toHaveAttribute(
    "href",
    "/plus?from=incognito",
  );
  await expect(card.getByRole("switch")).toHaveCount(0);
});

test("with Plus, the Incognito switch turns on (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample?plus=1`);
  const card = page.getByRole("region", { name: I.title });
  const sw = card.getByRole("switch", { name: I.label });
  await expect(sw).not.toBeChecked();
  await expect(async () => {
    await card.locator("label").click({ timeout: 1000 });
    await expect(sw).toBeChecked({ timeout: 1000 });
  }).toPass();
});
