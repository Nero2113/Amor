import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import sharp from "sharp";
import { hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { sceneryJpeg } from "./support/scenery";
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
const P = S.photos;
const toPhotos = async (page: Page, tag: string) => {
  await startNew(page, tag);
  await agree(page);
  await aboutMe(page);
  await page.getByRole("button", { name: "Yaba" }).click();
  await page.getByRole("button", { name: app.onboarding.next }).click();
  await page.getByRole("button", { name: S.verify.cta }).click();
  await expect(page).toHaveURL(`${APP}/onboarding/photos`);
};
/** Tap empty frame `frame` and pick files, as a person would. */
const pickPhotos = async (page: Page, files: Buffer[], frame = 1) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: P.addLabel.replace("{n}", String(frame)) }).click();
  await (
    await chooser
  ).setFiles(
    files.map((buffer, i) => ({ name: `sunset-${i}.jpg`, mimeType: "image/jpeg", buffer })),
  );
};
const photoCount = (page: Page, n: number) =>
  expect(page.getByTestId("photo-count")).toHaveText(P.count.replace("{n}", String(n)), {
    timeout: 20_000,
  });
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
    await pickPhotos(page, [await sceneryJpeg(), await sceneryJpeg(1200, 1600, 30)]);
    await photoCount(page, 2);
    await noSerious(page);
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
    await expect(book.locator("img")).toHaveCount(2); // their 2 photos are in the polaroids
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
    await expect(mine.locator("img")).toHaveCount(2);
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

test.describe("onboarding: photos", () => {
  test("photos are stored cleaned: WebP, upright, at most 1600px, no location or camera data", async ({
    page,
  }) => {
    await toPhotos(page, "clean");
    await pickPhotos(page, [await sceneryJpeg(3000, 2000)]);
    await photoCount(page, 1);
    const src = await page
      .getByRole("img", { name: P.photoAlt.replace("{n}", "1") })
      .getAttribute("src");
    expect(src, "photos are served through private, expiring links").toMatch(
      /\/object\/sign\/photos\/.+token=/,
    );
    const stored = Buffer.from(await (await page.request.get(src!)).body());
    const meta = await sharp(stored).metadata();
    expect(meta.format).toBe("webp");
    expect([meta.width, meta.height]).toEqual([1600, 1067]);
    expect(meta.exif, "no EXIF (camera, GPS) in the stored file").toBeUndefined();
    expect(stored.includes(Buffer.from("PhoneMaker"))).toBe(false);
  });

  const photo = (page: Page, n: number) =>
    page.getByRole("img", { name: P.photoAlt.replace("{n}", String(n)) });
  const pathOf = (u: string | null) => new URL(u!).pathname;

  test("each frame is its own: tap frame 4 and the photo goes in frame 4", async ({ page }) => {
    await toPhotos(page, "frame4");
    await pickPhotos(page, [await sceneryJpeg()], 4);
    await photoCount(page, 1);
    await expect(photo(page, 4)).toBeVisible();
    await expect(page.locator('[data-frame="4"][data-filled]')).toHaveCount(1);
    await expect(page.locator("[data-filled]")).toHaveCount(1);
    // Frame 1 (main) is still empty, so "Next" asks for a main photo.
    await pickPhotos(page, [await sceneryJpeg(1600, 1200, 30)], 2);
    await photoCount(page, 2);
    await page.getByRole("button", { name: app.onboarding.next }).click();
    await expect(page.getByRole("alert").filter({ hasText: P.mainError })).toBeVisible();
    await page.reload();
    await expect(photo(page, 4)).toBeVisible(); // the frame is saved, not just on screen
  });

  test("at least 2 photos are needed; making main swaps with frame 1; removing empties the frame", async ({
    page,
  }) => {
    await toPhotos(page, "twophotos");
    await page.getByRole("button", { name: app.onboarding.next }).click();
    await expect(page.getByRole("alert").filter({ hasText: P.minError })).toBeVisible();
    await expect(page).toHaveURL(`${APP}/onboarding/photos`);

    await pickPhotos(page, [await sceneryJpeg(), await sceneryJpeg(1600, 1200, 40)]);
    await photoCount(page, 2);
    const first = await photo(page, 1).getAttribute("src");
    const second = await photo(page, 2).getAttribute("src");

    await page.getByRole("button", { name: P.makeMainLabel.replace("{n}", "2") }).click();
    await expect
      .poll(async () => pathOf(await photo(page, 1).getAttribute("src")))
      .toBe(pathOf(second));
    expect(pathOf(await photo(page, 2).getAttribute("src"))).toBe(pathOf(first));

    await page.getByRole("button", { name: P.remove.replace("{n}", "1") }).click();
    await photoCount(page, 1);
    await expect(page.getByRole("button", { name: P.addLabel.replace("{n}", "1") })).toBeVisible();
    expect(pathOf(await photo(page, 2).getAttribute("src"))).toBe(pathOf(first)); // stays put
    // The removed file is gone from storage, not just hidden.
    expect((await page.request.get(second!)).ok()).toBe(false);

    await page.reload();
    await photoCount(page, 1); // saved, not just on screen
  });

  test("files that aren't photos get a clear message", async ({ page }) => {
    await toPhotos(page, "notphoto");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: P.addLabel.replace("{n}", "1") }).click();
    await (
      await chooser
    ).setFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
    await expect(
      page.getByRole("alert").filter({ hasText: /isn't a photo we can use/ }),
    ).toBeVisible();
    await photoCount(page, 0);
  });

  test("on a computer, a photo dragged onto frame 3 lands in frame 3", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "drag and drop is for computers");
    await toPhotos(page, "drop");
    const bytes = (await sceneryJpeg()).toString("base64");
    await page.locator('[data-frame="3"]').evaluate((board, b64) => {
      const file = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], "sunset.jpg", {
        type: "image/jpeg",
      });
      const dt = new DataTransfer();
      dt.items.add(file);
      board.dispatchEvent(new DragEvent("dragover", { bubbles: true, dataTransfer: dt }));
      board.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: dt }));
    }, bytes);
    await photoCount(page, 1);
    await expect(page.getByRole("img", { name: P.photoAlt.replace("{n}", "3") })).toBeVisible();
  });
});
