import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const X = app.chats.clock;

test("a new match shows its clock; without Plus, extending points to Amor Plus (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-new`);
  const clock = page.getByTestId("match-clock");
  await expect(clock).toContainText(/⏳ [45]h \d+m left to say hi/);
  await expect(clock.getByRole("link", { name: X.withPlus })).toHaveAttribute(
    "href",
    "/plus?from=extend",
  );
  await page.screenshot({ path: `screenshots/match-clock-${testInfo.project.name}.png` });
  const r = await new AxeBuilder({ page }).include("[data-testid=match-clock]").analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
});

test("with Plus, Add 24 hours extends the match once (preview)", async ({ page }) => {
  await page.goto(`${APP}/chats/sample-new?plus=1`);
  const clock = page.getByTestId("match-clock");
  await expect(async () => {
    await clock.getByRole("button", { name: X.extend }).click({ timeout: 1000 });
    await expect(clock).toContainText(X.extended, { timeout: 1000 });
  }).toPass();
  await expect(clock.getByRole("button", { name: X.extend })).toHaveCount(0);
});
