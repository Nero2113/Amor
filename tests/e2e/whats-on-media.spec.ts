import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const E = app.events;
const S = app.studio;

test("What's on shows approved posters, the details and a trailer (preview)", async ({ page }) => {
  await page.goto(`${APP}/events/sample`);
  const party = page.getByTestId("event").filter({ hasText: "Afrobeats Night" });
  const gallery = page.getByTestId("event").filter({ hasText: "Gallery Night" });
  await expect(party.getByRole("img", { name: S.form.poster })).toBeVisible();
  await expect(gallery.getByRole("img")).toHaveCount(0);
  await expect(party).toContainText("₦5,000");
  await expect(gallery).toContainText(S.show.free);

  await party
    .getByRole("button", { name: E.moreLabel.replace("{name}", "Afrobeats Night") })
    .click();
  const sheet = page.getByRole("dialog", { name: "Afrobeats Night" });
  for (const text of [S.categories.party, "Ages 21–35", "200 places", "Dress code: All white"])
    await expect(sheet).toContainText(text);
  await expect(sheet.locator("video")).toHaveCount(1);
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
});
