import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import sharp from "sharp";
import { hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { sceneryJpeg } from "./support/scenery";
import { choosePrompt } from "./support/prompts";
import { APP, signIn } from "./support/sign-in";

const S = app.onboarding.steps;
test.use({
  storageState: { cookies: [], origins: [] },
  // Chromium's fake microphone (a test tone), so the voice recorder can really record.
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
  permissions: ["microphone"],
});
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
const E = app.photos.editor;
const darkroom = (page: Page) => page.getByRole("dialog");
/** Tap empty frame `frame` and pick files, as a person would (the darkroom doesn't open yet). */
const choose = async (page: Page, files: Buffer[], frame = 1) => {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: P.addLabel.replace("{n}", String(frame)) }).click();
  await (
    await chooser
  ).setFiles(
    files.map((buffer, i) => ({ name: `sunset-${i}.jpg`, mimeType: "image/jpeg", buffer })),
  );
};
/** Pick photos for a frame and tape each one in from the darkroom, keeping the suggested crop. */
const pickPhotos = async (page: Page, files: Buffer[], frame = 1) => {
  await choose(page, files, frame);
  for (let i = 0; i < files.length; i++) {
    await expect(darkroom(page)).toBeVisible();
    await expect(page.getByTestId("crop-window")).toBeVisible();
    await tapeIn(page);
  }
  await expect(darkroom(page)).toBeHidden();
};
/** "Tape it in" (or "Use it anyway" when the friendly quality check has a note). */
const tapeIn = (page: Page) =>
  darkroom(page)
    .getByRole("button", { name: new RegExp(`^(${E.tapeIn}|${E.useAnyway})$`) })
    .click();
const editFrame = async (page: Page, n: number) => {
  await page.getByRole("button", { name: P.editLabel.replace("{n}", String(n)) }).click();
  await expect(darkroom(page)).toBeVisible();
};
const photoCount = (page: Page, n: number) =>
  expect(page.getByTestId("photo-count")).toHaveText(P.count.replace("{n}", String(n)), {
    timeout: 20_000,
  });
const VO = S.voice;
const TA = S.tastes;
/** The values step: first answer to each question, then Continue. */
async function answerValues(page: Page) {
  await expect(page).toHaveURL(`${APP}/onboarding/values`);
  const groups = page.getByRole("group");
  await expect(groups).toHaveCount(5); // the page has rendered all five questions
  for (const group of await groups.all()) await group.getByRole("radio").first().check();
  const next = page.getByRole("button", { name: app.onboarding.next });
  await expect(next).toBeEnabled();
  await next.click();
}
/** Tap stickers in "Things I love" and "Things I can't stand". */
async function pickTastes(page: Page, loves: string[], hates: string[]) {
  for (const [kind, names] of [
    ["tastes-love", loves],
    ["tastes-hate", hates],
  ] as const)
    for (const name of names)
      await page.getByTestId(kind).getByRole("button", { name, exact: true }).click();
}
/** Record on the cassette for about `ms` milliseconds (the fake microphone plays a tone). */
const recordVoice = async (page: Page, ms: number) => {
  await page.getByRole("button", { name: VO.record }).click();
  await expect(page.getByTestId("cassette")).toHaveAttribute("data-recording", "true");
  await page.waitForTimeout(ms);
  await page.getByRole("button", { name: VO.stop }).click();
  await expect(page.getByRole("button", { name: VO.play })).toBeVisible();
};
const toVoice = async (page: Page, tag: string) => {
  await toPhotos(page, tag);
  await pickPhotos(page, [await sceneryJpeg(), await sceneryJpeg(1600, 1200, 30)]);
  await photoCount(page, 2);
  await page.getByRole("button", { name: app.onboarding.next }).click();
  await expect(page).toHaveURL(`${APP}/onboarding/prompts`);
  for (const i of [1, 2, 3]) {
    await choosePrompt(page, i, i);
    await page.getByLabel(`${S.prompts.answer} ${i}`).fill(`Answer number ${i}.`);
  }
  await page.getByRole("button", { name: app.onboarding.next }).click();
  await expect(page).toHaveURL(`${APP}/onboarding/tastes`);
  await pickTastes(page, ["Jollof", "Suya", "Beach days"], []);
  await page.getByRole("button", { name: app.onboarding.next }).click();
  await answerValues(page);
  await expect(page).toHaveURL(`${APP}/onboarding/voice`);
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
  test("a new member goes through all 10 steps and lands in the app", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000); // nine steps, photos and a real recording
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
      await choosePrompt(page, i + 1, i + 1);
      await page.getByLabel(`${S.prompts.answer} ${i + 1}`).fill(a);
    }
    await noSerious(page);
    await shot("6-prompts");
    await page.getByRole("button", { name: app.onboarding.next }).click();

    // Loves and can't stand: 3 to 5 loves (Continue waits for 3), up to 5 can't-stands.
    await expect(page).toHaveURL(`${APP}/onboarding/tastes`);
    const next = page.getByRole("button", { name: app.onboarding.next });
    await pickTastes(page, ["Jollof", "Owambe"], []);
    await expect(next).toBeDisabled();
    await pickTastes(page, ["Beach days", "Afrobeats", "Live music"], ["Traffic"]);
    const loves = page.getByTestId("tastes-love");
    await expect(loves.getByRole("button", { name: "Gym", exact: true })).toBeDisabled(); // a 6th
    await expect(page.getByText(`${TA.lovesHint} · ${TA.count.replace("{n}", "5")}`)).toBeVisible();
    await expect(next).toBeEnabled();
    await noSerious(page);
    await shot("7-tastes");
    await next.click();

    // What matters to you: five values questions.
    await expect(page).toHaveURL(`${APP}/onboarding/values`);
    await noSerious(page);
    await shot("8-values");
    await answerValues(page);

    await expect(page).toHaveURL(`${APP}/onboarding/voice`);
    // Going back shows the picks still there.
    await page.goBack();
    await page.goBack();
    await expect(loves.getByRole("button", { name: "Jollof", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.goForward();
    await page.goForward();
    await expect(page).toHaveURL(`${APP}/onboarding/voice`);
    await expect(page.getByTestId("cassette")).toBeVisible();
    await noSerious(page);
    await shot("9-voice");
    await recordVoice(page, 2500);
    await page.getByRole("button", { name: VO.save }).click();
    await expect(page.getByText(VO.saved)).toBeVisible();
    await page.getByRole("button", { name: app.onboarding.next }).click();

    await expect(page).toHaveURL(`${APP}/onboarding/review`);
    const book = page.getByTestId("scrapbook");
    await expect(book.getByRole("heading", { name: /^Temi, \d\d$/ })).toBeVisible();
    await expect(book.getByText("Yaba, Lagos")).toBeVisible();
    await expect(book.getByText("Party jollof. No contest.")).toBeVisible();
    await expect(book.locator("img")).toHaveCount(2); // their 2 photos are in the polaroids
    await noSerious(page);
    await shot("10-review");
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
    // Tapping a polaroid opens the photo full screen, uncropped, with zoom.
    await mine.getByRole("button", { name: /^Open Temi, photo 1 full screen$/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").getByRole("img").dblclick();
    await expect(page.locator("[data-zoom]")).not.toHaveAttribute("data-zoom", "1.00");
    await page.getByRole("button", { name: app.photos.viewer.next }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    // Their voice intro plays from the cassette.
    const tape = mine.getByRole("button", {
      name: /^Play Temi's voice intro: Voice intro · 0:0\d$/,
    });
    await tape.click();
    await expect(mine.getByTestId("cassette")).toHaveAttribute("data-playing", "true");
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
    // A redirect can still be settling and abort the next visit: retry it.
    await expect(async () => {
      await page.goto(`${APP}/onboarding`);
    }).toPass();
    await expect(page).toHaveURL(`${APP}/onboarding/area`);
  });

  test("'Use my location' suggests the nearest area without sending the location anywhere", async ({
    page,
    context,
  }) => {
    // A made-up spot near Yaba (no real person's location).
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 6.5123, longitude: 3.3811 });
    const sent: string[] = [];
    page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
    await startNew(page, "locate");
    await agree(page);
    await aboutMe(page);
    await expect(page).toHaveURL(`${APP}/onboarding/area`);
    sent.length = 0;
    await page.getByRole("button", { name: S.area.useLocation }).click();
    await expect(page.getByText(`${S.area.yourArea}: Yaba`)).toBeVisible();
    expect(
      sent.filter((x) => x.includes("6.512") || x.includes("3.381")),
      "the phone's location never leaves the device",
    ).toEqual([]);
    await page.getByRole("button", { name: app.onboarding.next }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/verify`);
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

  test("a clip goes straight to storage, is checked and cleaned, and plays in its frame", async ({
    page,
  }) => {
    await toPhotos(page, "clip");
    await page.getByRole("button", { name: P.addClipLabel.replace("{n}", "3") }).click();
    await page.getByTestId("clip-input").setInputFiles("tests/fixtures/video/short-faststart.mp4");
    const clip = page.locator('[data-frame="3"] video');
    await expect(clip).toBeVisible({ timeout: 30_000 });
    const src = await clip.getAttribute("src");
    expect(src).toMatch(/\/object\/sign\/photos\/.+\.mp4\?token=/);
    const stored = Buffer.from(await (await page.request.get(src!)).body());
    expect(stored.includes(Buffer.from("+06.4550")), "the made-up location is gone").toBe(false);
    expect(stored.includes(Buffer.from("udta"))).toBe(false);
    // Clips are extra: one clip doesn't count toward the 2 photos.
    await page.getByRole("button", { name: app.onboarding.next }).click();
    await expect(page.getByRole("alert").filter({ hasText: P.minError })).toBeVisible();
    // Frame 1 never offers a clip.
    await expect(
      page.getByRole("button", { name: P.addClipLabel.replace("{n}", "1") }),
    ).toHaveCount(0);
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

    await editFrame(page, 2);
    await darkroom(page).getByRole("button", { name: E.makeMain }).click();
    await expect(darkroom(page)).toBeHidden();
    await expect
      .poll(async () => pathOf(await photo(page, 1).getAttribute("src")))
      .toBe(pathOf(second));
    expect(pathOf(await photo(page, 2).getAttribute("src"))).toBe(pathOf(first));

    await editFrame(page, 1);
    await darkroom(page).getByRole("button", { name: E.remove }).click();
    await photoCount(page, 1);
    await expect(page.getByRole("button", { name: P.addLabel.replace("{n}", "1") })).toBeVisible();
    expect(pathOf(await photo(page, 2).getAttribute("src"))).toBe(pathOf(first)); // stays put
    // The removed file is gone from storage, not just hidden.
    expect((await page.request.get(second!)).ok()).toBe(false);

    await page.reload();
    await photoCount(page, 1); // saved, not just on screen
  });

  test("the darkroom: the chosen crop is saved and shown in the frame", async ({
    page,
  }, testInfo) => {
    await toPhotos(page, "crop");
    await choose(page, [await sceneryJpeg(2400, 1200)]); // a wide photo: lots to choose from
    await expect(darkroom(page)).toBeVisible();
    await page.screenshot({ path: `screenshots/photo-darkroom-${testInfo.project.name}.png` });
    // Zoom in and drag the photo to the left (showing more of its right side).
    await darkroom(page).getByRole("slider", { name: E.zoom }).fill("2");
    const box = (await page.getByTestId("crop-window").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 80, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    // "Whole photo" shows it uncropped; back to the crop and tape it in.
    await darkroom(page).getByRole("radio", { name: E.whole }).click();
    await darkroom(page).getByRole("radio", { name: E.crop }).click();
    await tapeIn(page);
    await photoCount(page, 1);

    const placed = async () =>
      photo(page, 1).evaluate((img) => [parseFloat(img.style.width), parseFloat(img.style.left)]);
    await page.reload();
    const [width, left] = await placed();
    // Zoom 2 on a 2:1 photo in a 4:5 frame: 2 × 250% wide. Default crop would centre it (−200%).
    // (The frame's on-screen size is rounded to whole pixels, so allow a little either way.)
    expect(Math.abs(width! - 500)).toBeLessThan(10);
    expect(left).toBeLessThan(-210);

    // Tap the frame to adjust it again; "Save" keeps the new crop.
    await editFrame(page, 1);
    await darkroom(page).getByRole("slider", { name: E.zoom }).fill("1");
    await darkroom(page).getByRole("button", { name: E.save }).click();
    await expect(darkroom(page)).toBeHidden();
    await page.reload();
    expect(Math.abs((await placed())[0]! - 250)).toBeLessThan(5);
  });

  test("a blurry photo gets a friendly note, and can still be used", async ({ page }) => {
    await toPhotos(page, "blurry");
    const blurry = await sharp(await sceneryJpeg())
      .blur(12)
      .jpeg()
      .toBuffer();
    await choose(page, [blurry]);
    await expect(page.getByTestId("photo-issue")).toContainText(E.issues.blurry.title);
    // "Choose another" goes back to the picker for the same frame.
    const again = page.waitForEvent("filechooser");
    await darkroom(page).getByRole("button", { name: E.chooseAnother }).click();
    await (await again).setFiles({ name: "blurry.jpg", mimeType: "image/jpeg", buffer: blurry });
    await darkroom(page).getByRole("button", { name: E.useAnyway }).click();
    await photoCount(page, 1);
  });

  test("a very small photo gets a note about looking pixelated", async ({ page }) => {
    await toPhotos(page, "small");
    await choose(page, [await sceneryJpeg(480, 600)]);
    await expect(page.getByTestId("photo-issue")).toContainText(E.issues.small.title);
    await darkroom(page).getByRole("button", { name: E.close }).click();
    await expect(darkroom(page)).toBeHidden();
    await photoCount(page, 0); // closing the darkroom doesn't add it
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
    // Until the page's scripts have taken over, nothing listens for the drop; keep trying.
    await expect(async () => {
      await page.locator('[data-frame="3"]').evaluate((board, b64) => {
        const file = new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], "sunset.jpg", {
          type: "image/jpeg",
        });
        const dt = new DataTransfer();
        dt.items.add(file);
        board.dispatchEvent(new DragEvent("dragover", { bubbles: true, dataTransfer: dt }));
        board.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: dt }));
      }, bytes);
      await expect(darkroom(page)).toBeVisible({ timeout: 2000 });
    }).toPass();
    await tapeIn(page);
    await photoCount(page, 1);
    await expect(page.getByRole("img", { name: P.photoAlt.replace("{n}", "3") })).toBeVisible();
  });
});

test.describe("onboarding: voice intro", () => {
  test("record on the cassette, listen back, tape it in; it's stored privately as real audio", async ({
    page,
  }, testInfo) => {
    await toVoice(page, "voice");
    await recordVoice(page, 3000);
    await expect(page.getByTestId("cassette")).toContainText(/0:0[2-4]$/);
    await page.getByRole("button", { name: VO.play }).click();
    await expect(page.getByRole("button", { name: VO.pause })).toBeVisible();
    await page.screenshot({ path: `screenshots/voice-take-${testInfo.project.name}.png` });
    await page.getByRole("button", { name: VO.save }).click();
    await expect(page.getByText(VO.saved)).toBeVisible();

    await page.reload(); // saved, not just on screen
    await expect(page.getByRole("button", { name: VO.play })).toBeVisible();
    const src = await page.getByTestId("voice-audio").getAttribute("src");
    expect(src, "served through a private, expiring link").toMatch(
      /\/object\/sign\/voice\/.+token=/,
    );
    const file = Buffer.from(await (await page.request.get(src!)).body());
    const webm = file.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    const ogg = file.subarray(0, 4).toString("latin1") === "OggS";
    expect(webm || ogg, "a real Opus recording").toBe(true);
    expect(file.length).toBeLessThan(60_000); // ~3 s of compressed speech

    // Record again replaces it; Remove takes it away.
    await recordVoice(page, 1500);
    await page.getByRole("button", { name: VO.save }).click();
    await expect(page.getByText(VO.saved)).toBeVisible();
    expect((await page.request.get(src!)).ok(), "the old recording was deleted").toBe(false);
    await page.getByRole("button", { name: VO.remove }).click();
    await expect(page.getByRole("button", { name: VO.record })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: VO.record })).toBeVisible();
  });

  test("recording stops by itself at 30 seconds, with a countdown", async ({ page }) => {
    await toVoice(page, "voice30");
    await page.clock.install();
    await page.getByRole("button", { name: VO.record }).click();
    await expect(page.getByText(VO.left.replace("{s}", "30"))).toBeVisible();
    await page.clock.runFor(10_000);
    await expect(page.getByText(VO.left.replace("{s}", "20"))).toBeVisible();
    await page.clock.runFor(21_000);
    await expect(page.getByRole("button", { name: VO.play })).toBeVisible();
    await expect(page.getByTestId("cassette")).toContainText("0:00 / 0:30");
  });

  test("without a microphone, people are told kindly and can skip", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("No microphone", "NotFoundError"));
    });
    await toVoice(page, "nomic");
    await page.getByRole("button", { name: VO.record }).click();
    await expect(page.getByRole("alert").filter({ hasText: VO.noMic })).toBeVisible();
    await page.getByRole("button", { name: VO.skip }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/review`);
  });

  test("only the basics and 2 photos are required: everything else can be skipped", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await toPhotos(page, "skipper");
    // Photos can't be skipped.
    await expect(page.getByRole("button", { name: app.onboarding.skip })).toHaveCount(0);
    await pickPhotos(page, [await sceneryJpeg(), await sceneryJpeg(1600, 1200, 30)]);
    await photoCount(page, 2);
    await page.getByRole("button", { name: app.onboarding.next }).click();
    for (const step of ["prompts", "tastes", "values"]) {
      await expect(page).toHaveURL(`${APP}/onboarding/${step}`);
      await page.getByRole("button", { name: app.onboarding.skip }).click();
    }
    await expect(page).toHaveURL(`${APP}/onboarding/voice`);
    await page.getByRole("button", { name: VO.skip }).click();
    await expect(page).toHaveURL(`${APP}/onboarding/review`);
    await page.getByRole("button", { name: S.review.cta }).click();
    await expect(page).toHaveURL(`${APP}/discover`);
    // The Profile tab says what's left, each linking straight to it.
    await page.goto(`${APP}/profile`);
    const card = page.getByTestId("finish-profile");
    await expect(card).toBeVisible();
    for (const part of ["prompts", "tastes", "values", "voice"] as const)
      await expect(
        card.getByRole("link", { name: app.profile.finish.parts[part] }),
      ).toHaveAttribute("href", `/profile/${part}`);
  });
});
