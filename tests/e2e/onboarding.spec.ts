import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const S = app.onboarding.steps;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

const startNew = async (page: Page, tag: string) => {
  await signIn(page, newEmail(tag), `${APP}/sign-in`, { onboarded: false });
  await expect(page).toHaveURL(`${APP}/onboarding/consent`);
};
const agree = async (page: Page) => {
  // Tap the words, as a person would (the real checkbox is visually hidden behind the drawn box).
  for (const item of S.consent.items) await page.getByText(item, { exact: true }).click();
  await page.getByRole("button", { name: S.consent.cta }).click();
  await expect(page).toHaveURL(`${APP}/onboarding/about`);
};
const aboutMe = async (page: Page, dob = "1999-03-14") => {
  await page.getByLabel(S.about.firstName).fill("Temi");
  await page.getByLabel(S.about.dob).fill(dob);
  await page.getByText(S.about.genders.woman, { exact: true }).click();
  await page.getByText(S.about.interests.men, { exact: true }).click();
  await page.getByRole("button", { name: app.onboarding.next }).click();
};
const noSerious = async (page: Page) => {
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
    r.violations
      .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
      .map((v) => `${v.id}: ${v.nodes.length}`),
  ).toEqual([]);
};

test.describe("onboarding: build your scrapbook", () => {
  test("a new member goes through all 8 steps and lands in the app", async ({ page }, testInfo) => {
    const shot = (name: string) =>
      page.screenshot({ path: `screenshots/onboarding-${name}-${testInfo.project.name}.png` });
    await startNew(page, "onboard");
    await noSerious(page);
    await shot("1-consent");
    await agree(page);
    await noSerious(page);
    await shot("2-about");
    await aboutMe(page);

    await expect(page).toHaveURL(`${APP}/onboarding/area`);
    await page.getByRole("button", { name: "Yaba" }).click();
    await expect(page.getByText(`${S.area.yourArea}: Yaba`)).toBeVisible();
    await noSerious(page);
    await shot("3-area");
    await page.getByRole("button", { name: app.onboarding.next }).click();

    await expect(page).toHaveURL(`${APP}/onboarding/verify`);
    await shot("4-verify");
    await page.getByRole("button", { name: S.verify.cta }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/photos`);
    await expect(page.getByTestId("photo-slot")).toHaveCount(6);
    await shot("5-photos");
    await page.getByRole("button", { name: app.onboarding.next }).click();

    await expect(page).toHaveURL(`${APP}/onboarding/prompts`);
    const answers = [
      "Suya in Yaba, then live music.",
      "Party jollof. No contest.",
      "Words of affirmation.",
    ];
    for (const [i, a] of answers.entries()) {
      await page
        .getByLabel(S.prompts.numbered.replace("{n}", String(i + 1)))
        .selectOption({ index: i + 1 });
      await page.getByLabel(`${S.prompts.answer} ${i + 1}`).fill(a);
    }
    await noSerious(page);
    await shot("6-prompts");
    await page.getByRole("button", { name: app.onboarding.next }).click();

    await expect(page).toHaveURL(`${APP}/onboarding/voice`);
    await expect(page.getByTestId("cassette")).toBeVisible();
    await shot("7-voice");
    await page.getByRole("button", { name: app.onboarding.next }).click();

    await expect(page).toHaveURL(`${APP}/onboarding/review`);
    const book = page.getByTestId("scrapbook");
    await expect(book.getByRole("heading", { name: /^Temi, \d\d$/ })).toBeVisible();
    await expect(book.getByText("Yaba, Lagos")).toBeVisible();
    await expect(book.getByText("Party jollof. No contest.")).toBeVisible();
    await noSerious(page);
    await shot("8-review");
    await page.getByRole("button", { name: S.review.cta }).click();

    await expect(page).toHaveURL(`${APP}/discover`);
    await page.goto(`${APP}/onboarding`);
    await expect(page).toHaveURL(`${APP}/discover`); // finished members skip onboarding
    // Their own Profile tab now shows their scrapbook.
    await page.goto(`${APP}/profile`);
    const mine = page.getByTestId("scrapbook");
    await expect(mine.getByRole("heading", { name: /^Temi, \d\d$/ })).toBeVisible();
    await expect(mine.getByText("Words of affirmation.")).toBeVisible();
    await expect(page.getByText(app.profile.emptyNote)).toHaveCount(0);
  });

  test("under-18s are stopped at About you", async ({ page }) => {
    await startNew(page, "young");
    await agree(page);
    const today = new Date();
    const dob = `${today.getUTCFullYear() - 17}-01-01`;
    await aboutMe(page, dob);
    await expect(page).toHaveURL(`${APP}/onboarding/about`);
    await expect(page.getByText(S.about.dobError)).toBeVisible();
    await expect(page.getByLabel(S.about.firstName)).toHaveValue("Temi"); // nothing typed is lost
  });

  test("all three promises must be ticked", async ({ page }) => {
    await startNew(page, "consent");
    await page.getByText(S.consent.items[0]!, { exact: true }).click();
    await page.getByRole("button", { name: S.consent.cta }).click();
    await expect(page.getByRole("alert").filter({ hasText: S.consent.error })).toBeVisible();
    await expect(page).toHaveURL(`${APP}/onboarding/consent`);
  });

  test("people pick up where they left off, and can't skip ahead", async ({ page }) => {
    await startNew(page, "resume");
    await agree(page);
    await aboutMe(page);
    await expect(page).toHaveURL(`${APP}/onboarding/area`);
    await page.goto(`${APP}/onboarding/review`);
    await expect(page).toHaveURL(`${APP}/onboarding/area`);
    await page.goto(`${APP}/discover`);
    await expect(page).toHaveURL(/\/onboarding/);
    await page.goto(`${APP}/onboarding`);
    await expect(page).toHaveURL(`${APP}/onboarding/area`);
  });

  test("people outside Lagos join the waitlist and carry on", async ({ page }) => {
    await startNew(page, "ibadan");
    await agree(page);
    await aboutMe(page);
    await page.getByRole("button", { name: S.area.other }).click();
    await page.getByLabel(S.area.cityLabel).fill("Ibadan");
    await page.getByRole("button", { name: S.area.join }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/waitlist`);
    await expect(page.getByText(/Amor isn't in Ibadan yet/)).toBeVisible();
    await page.getByRole("link", { name: S.waitlist.cta }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/verify`);
  });
});
