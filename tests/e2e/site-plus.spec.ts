import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import site from "../../src/content/site.json";

const SITE = "http://localhost:3000";
const P = site.pages.plus;

test("the website has an Amor Plus page: perks, price, Free vs Plus, questions and a way in", async ({
  page,
}, testInfo) => {
  await page.goto(`${SITE}/plus`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(P.title);
  await expect(page.getByRole("main")).toContainText(site.plans.plus.price);
  for (const perk of P.perks) await expect(page.getByRole("main")).toContainText(perk.title);
  const table = page.getByRole("table", { name: P.compare.title });
  for (const row of P.compare.rows) await expect(table).toContainText(row[0]!);
  for (const q of P.questions) await expect(page.getByRole("main")).toContainText(q.q);
  await expect(page.getByRole("link", { name: P.cta }).first()).toHaveAttribute(
    "href",
    /app\.localhost:3000\/plus\?from=site$/,
  );
  await page.screenshot({
    path: `screenshots/site-plus-${testInfo.project.name}.png`,
    fullPage: true,
  });
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(
    0,
  );
});

test("Amor Plus is in the site menu, and Home and Pricing point to it", async ({
  page,
  isMobile,
}) => {
  await page.goto(`${SITE}/`);
  if (isMobile) await page.getByRole("button", { name: /menu/i }).click();
  await expect(page.getByRole("link", { name: P.navLabel, exact: true }).first()).toHaveAttribute(
    "href",
    "/plus",
  );
  for (const path of ["/", "/pricing"]) {
    await page.goto(`${SITE}${path}`);
    await expect(page.getByRole("link", { name: site.plans.more })).toHaveAttribute(
      "href",
      "/plus",
    );
  }
  await page.goto(`${SITE}/faq`);
  await expect(page.getByRole("main")).toContainText(P.faq.q);
});
