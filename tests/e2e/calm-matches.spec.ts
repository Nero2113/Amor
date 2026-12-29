import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";
import AxeBuilder from "@axe-core/playwright";

const N = app.discover.newMatches;

test("a match made while you were away: a quiet strip, never a takeover (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/discover/sample?matched=Tolu`);
  const strip = page.getByRole("region", { name: N.title });
  await expect(strip).toContainText(N.one.replace("{name}", "Tolu"));
  await expect(page.getByRole("dialog", { name: app.discover.match.title })).toBeHidden();
  await expect(
    strip.getByRole("link", { name: N.sayHi.replace("{name}", "Tolu") }),
  ).toHaveAttribute("href", "/chats/sample-new?start=1");
  await page.screenshot({ path: `screenshots/new-match-strip-${testInfo.project.name}.png` });
  const r = await new AxeBuilder({ page }).include("[data-testid=new-matches]").analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  await strip.getByRole("button", { name: N.later.replace("{name}", "Tolu") }).click();
  await expect(strip).toBeHidden();
  // The deck is still there, untouched.
  await expect(page.getByTestId("deck-card").first()).toBeVisible();
});

test("the Chats tab shows a dot for a new match (preview)", async ({ page }) => {
  await page.goto(`${APP}/discover/sample?matched=Tolu`);
  await expect(page.getByTestId("chats-dot").first()).toBeAttached();
});
