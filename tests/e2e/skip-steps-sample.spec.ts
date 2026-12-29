import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

for (const width of [360, 390, 1440]) {
  test(`skippable steps show "Skip for now"; photos don't (${width}px, preview)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    // Someone still onboarding (finished members are sent to Discover from onboarding pages).
    await page.context().clearCookies();
    await signIn(page, newEmail("skip"), undefined, { onboarded: false });
    await page.waitForLoadState("networkidle"); // let sign-in's own redirect finish first
    for (const step of ["tastes", "values"]) {
      await page.goto(`${APP}/onboarding/${step}/sample`);
      await expect(page.getByRole("button", { name: app.onboarding.skip })).toBeVisible();
      await expect(page.getByText(app.onboarding.skipNote)).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await page.screenshot({ path: `test-results/skip-values-${width}.png`, fullPage: true });
    await page.goto(`${APP}/onboarding/photos/sample`);
    await expect(page.getByRole("button", { name: app.onboarding.skip })).toHaveCount(0);
  });

  test(`the profile lists what was skipped (${width}px, preview)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${APP}/profile/sample`);
    const card = page.getByTestId("finish-profile");
    await expect(card.getByRole("link", { name: app.profile.finish.parts.values })).toHaveAttribute(
      "href",
      "/profile/values",
    );
    await expect(card.getByRole("link", { name: app.profile.finish.parts.voice })).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: `test-results/finish-card-${width}.png` });
  });
}
