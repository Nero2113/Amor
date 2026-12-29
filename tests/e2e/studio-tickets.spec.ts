import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi, makeOrganiser, savePayouts, ticketSetupOf } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const O = app.organise;
const S = app.studio;
const T = app.studio.tickets;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

/** To the Details step of a new event. */
async function toDetails(page: Page, name: string) {
  await page.getByRole("button", { name: O.newEvent }).click();
  const sheet = page.getByRole("dialog", { name: O.form.title });
  await sheet.getByLabel(O.form.name).fill(name);
  await sheet.getByLabel(O.form.venue).fill("Test Venue");
  await sheet.getByLabel(O.form.area).selectOption({ index: 1 });
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("button", { name: S.next }).click();
  return sheet;
}

test("without a bank account, selling on Amor says why and links to Payouts", async ({ page }) => {
  const email = newEmail("seller");
  await signIn(page, email);
  await makeOrganiser(email);
  await page.goto(`${APP}/studio`);
  const sheet = await toDetails(page, "No bank yet");
  await expect(sheet.getByRole("radio", { name: S.form.sell })).toBeDisabled();
  await expect(sheet.getByText(T.needPayouts)).toBeVisible();
  await expect(sheet.getByRole("radio", { name: S.form.free })).toBeChecked();
  await axe(page);
  await sheet.getByRole("link", { name: T.addPayouts }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("heading", { name: S.payouts.title })).toBeInViewport();
});

test("an organiser sells two ticket types with an early-bird price and a promo code", async ({
  page,
}) => {
  const email = newEmail("seller");
  await signIn(page, email);
  const userId = await makeOrganiser(email);
  await savePayouts(userId);
  await page.goto(`${APP}/studio`);
  const name = `Ticket Night ${Math.random().toString(36).slice(2, 6)}`;
  const sheet = await toDetails(page, name);
  await sheet.getByRole("radio", { name: S.form.sell }).check();
  // A link typed by hand stays as typed, from the first "https://".
  const link = sheet.getByLabel(S.form.sellLink);
  await expect(link).toHaveValue("");
  await link.pressSequentially("https://ab");
  await expect(link).toHaveValue("https://ab");
  await link.fill("");

  const one = sheet.getByRole("group", { name: T.type.replace("{n}", "1") });
  await one.getByLabel(T.name).fill("Standard");
  await one.getByLabel(T.price).fill("5000");
  await one.getByLabel(T.places).fill("100");
  await one.getByLabel(T.earlyPrice).fill("4000");
  // Early-bird must end before the event starts (tomorrow evening): end it in an hour.
  const inAnHour = new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 16);
  await one.getByLabel(T.earlyUntil).fill(inAnHour);
  await expect(one.getByText(T.youGet.replace("{amount}", "4,500"))).toBeVisible();
  await expect(one.getByText(T.youGetEarly.replace("{amount}", "3,600"))).toBeVisible();

  await sheet.getByRole("button", { name: T.addType }).click();
  const two = sheet.getByRole("group", { name: T.type.replace("{n}", "2") });
  await two.getByLabel(T.name).fill("VIP");
  await two.getByLabel(T.price).fill("100");
  await two.getByLabel(T.places).fill("20");
  await sheet.getByRole("button", { name: S.next }).click();
  await expect(sheet.getByText(T.errors.checkTypes)).toBeVisible();
  await two.getByLabel(T.price).fill("15000");

  await sheet.getByRole("button", { name: T.addPromo }).click();
  const code = sheet.getByRole("group", { name: T.promo.replace("{n}", "1") });
  await code.getByLabel(T.code).fill("lagos20");
  await code.getByLabel(T.percent).fill("20");
  await expect(code.getByLabel(T.code)).toHaveValue("LAGOS20");
  await axe(page);

  await sheet.getByRole("button", { name: S.next }).click();
  const preview = sheet.getByRole("list", { name: T.view });
  await expect(preview.getByRole("listitem")).toHaveCount(2);
  await expect(preview).toContainText("Standard");
  await expect(preview).toContainText("₦4,000");
  await expect(preview).toContainText("VIP");
  await expect(preview).toContainText("₦15,000");
  await axe(page);
  await sheet.getByRole("button", { name: S.publish }).click();
  await expect(sheet).toBeHidden();

  const row = page.getByTestId("org-event").filter({ hasText: name });
  await expect(row).toContainText("₦5,000");
  const setup = await ticketSetupOf(name);
  expect(setup.types.map((t) => [t.name, t.price_kobo, t.early_price_kobo])).toEqual([
    ["Standard", 500_000, 400_000],
    ["VIP", 1_500_000, null],
  ]);
  expect(setup.promos.map((p) => [p.code, p.percent_off])).toEqual([["LAGOS20", 20]]);

  // Editing opens with what was saved; a change keeps the same ticket types.
  await row.getByRole("button", { name: O.edit }).click();
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("button", { name: S.next }).click();
  await expect(sheet.getByRole("radio", { name: S.form.sell })).toBeChecked();
  await expect(sheet.getByLabel(S.form.sellLink)).toHaveValue("");
  await expect(one.getByLabel(T.price)).toHaveValue("5000");
  await expect(code.getByLabel(T.code)).toHaveValue("LAGOS20");
  await two.getByLabel(T.places).fill("30");
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("button", { name: S.saveChanges }).click();
  await expect(sheet).toBeHidden();
  const after = await ticketSetupOf(name);
  expect(after.types.map((t) => [t.id, t.places])).toEqual([
    [setup.types[0]!.id, 100],
    [setup.types[1]!.id, 30],
  ]);

  // Back to Free takes the tickets off.
  await row.getByRole("button", { name: O.edit }).click();
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("radio", { name: S.form.free }).check();
  // Amor's What's on link isn't theirs: they give their own.
  await expect(sheet.getByLabel(O.form.link)).toHaveValue("");
  await sheet.getByLabel(O.form.link).fill("https://example.com/mine");
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("button", { name: S.saveChanges }).click();
  await expect(sheet).toBeHidden();
  expect(await ticketSetupOf(name)).toEqual({ types: [], promos: [] });
});
