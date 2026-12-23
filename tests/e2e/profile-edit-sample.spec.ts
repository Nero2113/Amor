import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const ED = app.profile.editor;

for (const width of [360, 390, 1440]) {
  test(`Edit profile lists every section and passes axe at ${width}px (preview)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${APP}/profile/edit/sample`);
    await expect(page.getByRole("heading", { level: 1, name: ED.title })).toBeVisible();
    for (const [key, s] of Object.entries(ED.sections))
      await expect(page.getByRole("link", { name: new RegExp(s.title) })).toHaveAttribute(
        "href",
        `/profile/${key}`,
      );
    await expect(page.getByText(ED.status.photos.replace("{n}", "4"))).toBeVisible();
    await expect(page.getByText(ED.status.noVoice)).toBeVisible();
    // Nothing spills sideways on a small phone.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const scan = await new AxeBuilder({ page }).analyze();
    expect(scan.violations).toEqual([]);
    await page.screenshot({ path: `test-results/profile-edit-${width}.png`, fullPage: true });
  });
}
