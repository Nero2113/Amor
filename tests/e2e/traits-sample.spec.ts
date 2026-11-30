import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const T = app.traits;

test("About me & My Type: pick traits (personality up to 3), set a type, save", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/profile/traits/sample`);
  const about = page.getByRole("region", { name: T.aboutMe });
  const type = page.getByRole("region", { name: T.myType });
  const height = about.getByRole("group", { name: T.height });
  await expect(async () => {
    await height.getByRole("button", { name: T.labels.h170_180 }).click();
    await expect(height.getByRole("button", { name: T.labels.h170_180 })).toHaveAttribute(
      "aria-pressed",
      "true",
      { timeout: 500 },
    );
  }).toPass();
  const personality = about.getByRole("group", { name: new RegExp(T.personality) });
  for (const k of ["calm", "funny", "romantic"] as const)
    await personality.getByRole("button", { name: T.labels[k] }).click();
  await expect(personality.getByRole("button", { name: T.labels.outgoing })).toBeDisabled(); // a 4th
  await type
    .getByRole("group", { name: T.build })
    .getByRole("button", { name: T.labels.athletic })
    .click();
  await type
    .getByRole("group", { name: T.loves })
    .getByRole("button", { name: /Jollof/ })
    .click();
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.screenshot({
    path: `screenshots/traits-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: T.save }).click();
  await expect(page.getByRole("status").filter({ hasText: T.saved })).toBeVisible();
});

test("profiles show height, style and personality, never build; Discover nudges to fill in", async ({
  page,
}) => {
  await page.goto(`${APP}/profile/sample`);
  const about = page.getByTestId("scrapbook").getByRole("list", { name: T.aboutMe });
  await expect(about.getByRole("listitem")).toHaveText([
    T.labels.h160_170,
    T.labels.afro_native,
    T.labels.funny,
    T.labels.ambitious,
  ]);
  for (const b of ["slim", "athletic", "average", "curvy", "big"] as const)
    await expect(page.getByText(T.labels[b], { exact: true })).toHaveCount(0);
  await page.goto(`${APP}/discover/sample`);
  const nudge = page.getByTestId("nudge");
  await expect(nudge).toContainText(T.nudgeValues);
  await expect(nudge).toContainText(T.nudgeType);
  await nudge.getByRole("button", { name: T.dismiss }).click();
  await expect(nudge).toHaveCount(0);
});
