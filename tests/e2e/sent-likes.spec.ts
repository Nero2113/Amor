import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const L = app.likes;

test("Likes has a Sent tab: people you liked who haven't liked you back (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/likes/sample`);
  await expect(page.getByRole("tab", { name: L.tabYou })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: L.tabSent }).click();
  const sent = page.getByRole("tabpanel", { name: L.tabSent });
  await expect(sent.getByText(L.sentLead)).toBeVisible();
  const chioma = sent.getByRole("link", { name: /Chioma, 27/ });
  await expect(chioma).toHaveAttribute("href", /\/people\//);
  await expect(sent.getByText(L.sentSuper)).toBeVisible();
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `screenshots/sent-likes-${testInfo.project.name}.png` });
});
