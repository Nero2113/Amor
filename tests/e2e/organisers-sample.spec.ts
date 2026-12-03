import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const G = app.moderation.organisers;

test("admins approve or decline organisers and can remove an event's check-ins (preview)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/moderation/organisers/sample`);
  await expect(page.getByRole("heading", { level: 1, name: G.title })).toBeVisible();
  const rows = page.getByTestId("organiser");
  await expect(rows).toHaveCount(3);
  const tobi = rows.filter({ hasText: "Lagos Vibes" });
  await expect(tobi).toContainText("08031234567");
  await expect(tobi.getByRole("link", { name: /instagram\.com\/lagosvibes/ })).toBeVisible();
  await page.screenshot({ path: `screenshots/organisers-${testInfo.project.name}.png` });
  await tobi.getByRole("button", { name: G.approve }).click();
  await expect(tobi).toContainText(G.approved);
  // Declining needs a reason.
  const kemi = rows.filter({ hasText: "Kemi's Kitchen Parties" });
  await kemi.getByRole("button", { name: G.decline }).click();
  await kemi.getByRole("button", { name: G.confirmDecline }).click();
  await expect(kemi.getByRole("alert")).toBeVisible();
  await kemi.getByLabel(G.reason).fill("We couldn't find these events anywhere");
  await kemi.getByRole("button", { name: G.confirmDecline }).click();
  await expect(kemi).toContainText(G.declined);
  // An approved organiser's events: remove check-ins (with a reason).
  const art = rows.filter({ hasText: "Art Lovers Lagos" });
  await art.getByRole("button", { name: G.events }).click();
  await expect(art).toContainText("Gallery Night");
  await expect(art).toContainText(G.checkins.replace("{n}", "12"));
  await art.getByRole("button", { name: G.removeCheckins }).click();
  await art.getByLabel(G.removeCheckinsReason).fill("The code was posted on Twitter");
  await art.getByRole("button", { name: G.confirmRemoveCheckins }).click();
  await expect(art).toContainText(G.checkins.replace("{n}", "0"));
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
