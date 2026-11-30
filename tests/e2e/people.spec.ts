import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, createMember, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

// Every test signs in its own member, who gets a finished profile so they can see people.
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

const viewer = async (page: Page, tag: string) => {
  const email = newEmail(tag);
  await signIn(page, email);
  return activateProfile(email, { firstName: "Temi" });
};
const notFound = (page: Page) => expect(page.getByTestId("person-not-found")).toBeVisible();

test.describe("other members' profiles (verification switch off, as now)", () => {
  test("an unverified member's profile opens, with a 'Not verified yet' sticker", async ({
    page,
  }, testInfo) => {
    await viewer(page, "viewer");
    const ada = await createMember({ firstName: "Ada" });
    await page.goto(`${APP}/people/${ada}`);
    const book = page.getByTestId("full-profile");
    await expect(book.getByRole("heading", { level: 1, name: /^Ada, \d\d$/ })).toBeVisible();
    await expect(book.getByText("Ada's answer 2.")).toBeVisible();
    await expect(book.getByTestId("not-verified")).toHaveText(app.profile.notVerified);
    await expect(book.getByTestId("verified-stamp")).toHaveCount(0);
    // The full view: their loves as stickers, and no Pass / Like (that's for Discover).
    await expect(
      book.getByRole("list", { name: app.profile.loves }).getByRole("listitem"),
    ).toHaveCount(3);
    await expect(
      page.getByRole("button", { name: app.discover.deck.like, exact: true }),
    ).toHaveCount(0);

    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      ),
    );
    const r = await new AxeBuilder({ page }).analyze();
    expect(
      r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
    ).toEqual([]);
    await page.screenshot({ path: `screenshots/person-${testInfo.project.name}.png` });
  });

  test("a verified member's profile carries the verified stamp", async ({ page }) => {
    await viewer(page, "viewer-v");
    const funke = await createMember({ firstName: "Funke", verified: true });
    await page.goto(`${APP}/people/${funke}`);
    await expect(page.getByTestId("verified-stamp")).toHaveText(app.profile.verified);
    await expect(page.getByTestId("not-verified")).toHaveCount(0);
  });

  test("paused members, people still onboarding and made-up links show 'not available'", async ({
    page,
  }) => {
    await viewer(page, "viewer-n");
    const paused = await createMember({ firstName: "Bisi", status: "paused" });
    const newbie = await createMember({ firstName: "Kunle", status: "onboarding" });
    for (const id of [paused, newbie, "00000000-0000-4000-8000-000000000000", "not-an-id"]) {
      await page.goto(`${APP}/people/${id}`);
      await notFound(page);
      await expect(page.getByTestId("full-profile")).toHaveCount(0);
    }
  });

  test("'Preview my profile' shows your scrapbook the way others see it", async ({ page }) => {
    await viewer(page, "preview");
    await page.goto(`${APP}/profile`);
    await page.getByRole("link", { name: app.people.previewButton }).click();
    await expect(page).toHaveURL(new RegExp(`${APP}/people/[0-9a-f-]{36}$`));
    await expect(page.getByText(app.people.preview)).toBeVisible();
    // Next.js keeps the Profile tab hidden in the background for an instant "back", so look
    // only at what's on screen.
    await expect(page.getByRole("heading", { level: 1, name: /^Temi, \d\d$/ })).toBeVisible();
    await expect(page.getByTestId("not-verified").filter({ visible: true })).toBeVisible();
    await page.getByRole("link", { name: app.people.backToProfile }).click();
    await expect(page).toHaveURL(`${APP}/profile`);
  });

  test("people who are signed out are sent to sign in first", async ({ page }) => {
    const ada = await createMember({ firstName: "Ada" });
    await page.goto(`${APP}/people/${ada}`);
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fpeople%2F/);
  });
});

test("finishing onboarding on another device doesn't trap you in a redirect loop", async ({
  page,
}) => {
  // Their login token was issued while they were still onboarding…
  const email = newEmail("loop");
  await signIn(page, email, `${APP}/sign-in`, { onboarded: false });
  await expect(page).toHaveURL(`${APP}/onboarding/consent`); // settled on step 1
  await page.waitForLoadState("networkidle");
  // …then their profile was finished elsewhere (here: made active directly).
  await activateProfile(email, { firstName: "Temi" });
  await page.goto(`${APP}/discover`);
  await expect(page).toHaveURL(`${APP}/discover`); // picked up a fresh token on the way
  await page.goto(`${APP}/onboarding`);
  await expect(page).toHaveURL(`${APP}/discover`);
});
