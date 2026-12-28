import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, agreedToOldPolicy } from "./support/admin";
import { APP, signIn } from "./support/sign-in";

const S = app.onboarding.steps.consent;
const U = app.consentUpdate;
const P = app.policyUpdate;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);

test("sign-up asks for explicit consent to use faith and who you're interested in (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/design/consent`);
  await expect(page.getByText(S.items[3]!, { exact: true })).toBeVisible();
  expect(S.items).toHaveLength(4);
});

test("members who joined before are asked once (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/consent-update`);
  const card = page.getByRole("region", { name: U.title });
  await expect(card).toContainText(U.body);
  await expect(card.getByRole("link", { name: U.read })).toHaveAttribute("href", /\/privacy$/);
  await card.getByText(S.items[3]!, { exact: true }).click();
  await card.getByRole("button", { name: U.agree }).click();
  await expect(card).toBeHidden();
});

test.describe("after a policy change", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("members who agreed to the old Privacy policy and Terms are told about the update once", async ({
    page,
  }) => {
    const email = await signIn(page);
    const id = await activateProfile(email, { firstName: "Bisi", area: "Yaba" });
    await agreedToOldPolicy(id);
    await page.goto(`${APP}/discover`);
    const card = page.getByRole("region", { name: P.title });
    await expect(card).toContainText(P.body);
    await expect(card.getByRole("link", { name: P.privacy })).toHaveAttribute("href", /\/privacy$/);
    await expect(card.getByRole("link", { name: P.terms })).toHaveAttribute("href", /\/terms$/);
    expect(await serious(page)).toEqual([]);
    await card.getByRole("button", { name: P.ok }).click();
    await expect(card).toBeHidden();
    await page.reload({ waitUntil: "load" }); // the whole streamed page, notice slot included
    await expect(page.getByRole("region", { name: P.title })).toHaveCount(0);
  });

  test("once dismissed, the update notice doesn't come back on the other tabs", async ({
    page,
  }) => {
    const email = await signIn(page);
    const id = await activateProfile(email, { firstName: "Tobi", area: "Yaba" });
    await agreedToOldPolicy(id);
    await page.goto(`${APP}/discover`);
    const card = page.getByRole("region", { name: P.title });
    await card.getByRole("button", { name: P.ok }).click();
    await expect(card).toBeHidden();
    // Move around the app the way a member does: the tab bar (phones) or side menu (PC).
    const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
    for (const [name, url] of [
      ["Dates", /\/dates/],
      ["Profile", /\/profile/],
      ["Discover", /\/discover/],
    ] as const) {
      await nav.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("region", { name: P.title })).toHaveCount(0);
    }
  });
});
