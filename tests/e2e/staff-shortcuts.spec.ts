import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const S = app.settings.staff;

async function clean(page: import("@playwright/test").Page) {
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
}

test("an admin's staff card in Settings links every staff page (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample?staff=admin`);
  const card = page.getByRole("region", { name: S.title });
  const links: [string, string][] = [
    [S.reports, "/moderation"],
    [S.appeals, "/moderation/appeals"],
    [S.moves, "/moderation/moves"],
    [S.organisers, "/moderation/organisers"],
    [S.mixers, "/moderation/mixers"],
    [S.cities, "/moderation/cities"],
    [S.sources, "/moderation/sources"],
    [S.media, "/moderation/media"],
    [S.spots, "/venues"],
  ];
  for (const [name, href] of links)
    await expect(card.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  await clean(page);
});

test("a moderator sees only the moderation pages; a venue admin only date spots (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/settings/sample?staff=moderator`);
  let card = page.getByRole("region", { name: S.title });
  await expect(card.getByRole("link", { name: S.reports, exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: S.media, exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: S.organisers, exact: true })).toHaveCount(0);
  await expect(card.getByRole("link", { name: S.spots, exact: true })).toHaveCount(0);
  await page.goto(`${APP}/settings/sample?staff=venue`);
  card = page.getByRole("region", { name: S.title });
  await expect(card.getByRole("link", { name: S.spots, exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: S.reports, exact: true })).toHaveCount(0);
});

test("the staff area has a way back to Amor (preview)", async ({ page }) => {
  for (const path of ["/moderation/sample", "/venues/sample"]) {
    await page.goto(`${APP}${path}`);
    await expect(
      page.getByRole("banner").getByRole("link", { name: app.nav.backToAmor }),
    ).toHaveAttribute("href", "/discover");
  }
});
