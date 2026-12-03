import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const E = app.events;

test("What's on, and checking in with a code (preview, no server calls)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/events/sample`);
  await expect(page.getByRole("heading", { level: 1, name: E.title })).toBeVisible();
  const cards = page.getByTestId("event");
  await expect(cards).toHaveCount(3);
  const live = cards.filter({ hasText: "Afrobeats Night" });
  await expect(live).toContainText("Hard Rock Lagos · Victoria Island");
  await expect(live).toContainText(E.by.replace("{organiser}", "Lagos Vibes"));
  await expect(live.getByRole("link", { name: new RegExp(E.info) })).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  await expect(
    cards.filter({ hasText: "Gallery Night" }).getByRole("button", { name: E.checkIn }),
  ).toHaveCount(0);
  await page.screenshot({ path: `screenshots/whats-on-${testInfo.project.name}.png` });
  await live.getByRole("button", { name: E.checkIn }).click();
  const sheet = page.getByRole("dialog", { name: E.checkInTitle });
  await sheet.getByLabel(E.codeLabel).fill("wrong1");
  await sheet.getByRole("button", { name: E.submit }).click();
  await expect(sheet.getByRole("alert")).toHaveText(E.wrong);
  await sheet.getByLabel(E.codeLabel).fill("k7mq 3p");
  await sheet.getByRole("button", { name: E.submit }).click();
  await expect(sheet.getByRole("status")).toHaveText(E.ok.replace("{event}", "Afrobeats Night"));
  await expect(sheet).toContainText(E.privacy);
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

test("a poster's QR link fills in the code (preview)", async ({ page }) => {
  await page.goto(`${APP}/check-in/sample?code=K7MQ3P`);
  await expect(page.getByLabel(E.codeLabel)).toHaveValue("K7MQ3P");
});

test("You were both at… on a full profile (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample`);
  const sheet = page.getByRole("dialog", {
    name: app.discover.deck.openProfile.replace("{name}", "Chioma"),
  });
  await expect(async () => {
    await page
      .getByRole("button", { name: app.discover.deck.seeProfile.replace("{name}", "Chioma") })
      .click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(sheet.getByTestId("both-at")).toHaveText(
    E.bothAt.replace("{event}", "Gallery Night"),
  );
});
