import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const V = app.venues;

test("venue admin: search, edit and hide spots; see members' flags (preview, no server calls)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/venues/sample`);
  await expect(page.getByRole("heading", { level: 1, name: V.title })).toBeVisible();
  const rows = page.getByTestId("venue-row");
  await expect(rows).toHaveCount(7);
  await page.getByLabel(V.search).fill("lagoon");
  await expect(rows).toHaveCount(1);
  await page.getByLabel(V.search).fill("");
  await page.getByLabel(V.kind).selectOption({ label: app.dates.kinds.beach });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Elegushi Beach");
  await page.screenshot({ path: `screenshots/venues-${testInfo.project.name}.png` });
  // Edit
  await page.getByRole("button", { name: V.edit.replace("{spot}", "Elegushi Beach") }).click();
  const sheet = page.getByRole("dialog", { name: V.edit.replace("{spot}", "Elegushi Beach") });
  await sheet.getByLabel(V.form.name).fill("Elegushi Public Beach");
  // Coordinates can be typed with a decimal point (and a minus sign).
  await sheet.getByLabel(V.form.lat).fill("");
  await sheet.getByLabel(V.form.lat).pressSequentially("6.4521");
  await expect(sheet.getByLabel(V.form.lat)).toHaveValue("6.4521");
  await sheet.getByLabel(V.form.lng).fill("");
  await sheet.getByLabel(V.form.lng).pressSequentially("3.47");
  await expect(sheet.getByLabel(V.form.lng)).toHaveValue("3.47");
  await sheet.getByRole("button", { name: V.form.save }).click();
  await expect(sheet.getByText(V.form.saved)).toBeVisible();
  // Hide, with a reason
  await sheet.getByRole("button", { name: V.form.hide }).click();
  await sheet.getByLabel(V.form.reason).fill("Closed for repairs");
  await sheet.getByRole("button", { name: V.form.hideConfirm }).click();
  await expect(sheet.getByRole("button", { name: V.form.unhide })).toBeVisible();
  await new AxeBuilder({ page })
    .include("dialog")
    .analyze()
    .then((r) => expect(r.violations.map((v) => v.id)).toEqual([]));
  await sheet.getByRole("button", { name: app.discover.deck.close }).click();
  await expect(rows.first()).toContainText("Elegushi Public Beach");
  await expect(rows.first()).toContainText(V.hidden);
  // Flags
  await page.getByRole("tab", { name: V.tabs.flags }).click();
  await expect(page.getByTestId("flag")).toHaveCount(2);
  await page.getByTestId("flag").first().getByRole("button", { name: V.flags.resolve }).click();
  await expect(page.getByTestId("flag")).toHaveCount(1);
  await new AxeBuilder({ page })
    .analyze()
    .then((r) =>
      expect(
        r.violations
          .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
          .map((v) => v.id),
      ).toEqual([]),
    );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  expect(calls).toEqual([]);
});
