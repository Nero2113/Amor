import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const S = app.moderation.sources;

for (const width of [360, 390, 1440]) {
  test(`Sign-up sources: tags, sign-ups and finished profiles, by period (${width}px, preview)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${APP}/moderation/sources/sample`);
    await expect(page.getByRole("heading", { level: 1, name: S.title })).toBeVisible();
    const first = page.getByRole("row").nth(1);
    await expect(first.getByRole("rowheader")).toHaveText("tiktok-ep1");
    await expect(first).toContainText("48");
    await expect(first).toContainText("31");
    await expect(page.getByText(S.total.replace("{n}", "91"))).toBeVisible();
    await page.getByRole("link", { name: S.periods["7"] }).click();
    await expect(page).toHaveURL(/days=7/);
    await expect(page.getByRole("link", { name: S.periods["7"] })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: `test-results/sources-${width}.png`, fullPage: true });
  });
}
