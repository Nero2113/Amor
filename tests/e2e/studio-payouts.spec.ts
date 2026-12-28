import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi, makeOrganiser, saveOldPayouts } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const P = app.studio.payouts;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

const axe = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
};

test("an approved organiser adds the bank account ticket money goes to", async ({ page }) => {
  const email = newEmail("payouts");
  await signIn(page, email);
  await makeOrganiser(email);
  await page.goto(`${APP}/studio`);
  const card = page.getByRole("region", { name: P.title });

  await card.getByRole("button", { name: P.add }).click();
  await card.getByLabel(P.bank).selectOption({ label: "Test Bank" });
  await card.getByLabel(P.number).fill("12345");
  await card.getByRole("button", { name: P.check, exact: true }).click();
  await expect(card.getByText(P.badNumber)).toBeVisible();

  await card.getByLabel(P.number).fill("0000000000");
  await card.getByRole("button", { name: P.check, exact: true }).click();
  await expect(card.getByText(P.notFound)).toBeVisible();
  await axe(page);

  await card.getByLabel(P.number).fill("0123456789");
  await card.getByRole("button", { name: P.check, exact: true }).click();
  await expect(card.getByText("TEST ACCOUNT")).toBeVisible();
  await axe(page);
  await card.getByRole("button", { name: P.confirm }).click();

  const saved = P.saved
    .replace("{bank}", "Test Bank")
    .replace("{last4}", "6789")
    .replace("{name}", "TEST ACCOUNT");
  await expect(card.getByText(saved)).toBeVisible();
  await page.reload();
  await expect(card.getByText(saved)).toBeVisible();
  await expect(card.getByRole("button", { name: P.change })).toBeVisible();
  expect(await page.content()).not.toContain("0123456789");
  await axe(page);
});

test("an organiser whose account was set up for split payments confirms it, so Amor can pay them after events", async ({
  page,
}) => {
  const email = newEmail("payouts-old");
  await signIn(page, email);
  await saveOldPayouts(await makeOrganiser(email));
  await page.goto(`${APP}/studio`);
  const card = page.getByRole("region", { name: P.title });
  await expect(card.getByText(P.needsConfirm)).toBeVisible();
  await expect(card.getByText(P.needsConfirmHint)).toBeVisible();
  await axe(page);

  await card.getByRole("button", { name: P.confirmAccount }).click();
  await card.getByLabel(P.bank).selectOption({ label: "Test Bank" });
  await card.getByLabel(P.number).fill("0123456789");
  await card.getByRole("button", { name: P.check, exact: true }).click();
  await card.getByRole("button", { name: P.confirm }).click();
  await expect(card.getByText(P.needsConfirm)).toHaveCount(0);
  await page.reload();
  await expect(card.getByRole("button", { name: P.change })).toBeVisible();
  await expect(card.getByText(P.needsConfirm)).toHaveCount(0);
  expect(await page.content()).not.toContain("0123456789");
});
