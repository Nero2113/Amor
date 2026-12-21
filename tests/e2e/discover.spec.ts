import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  createMember,
  hasDataApi,
  setAgeRange,
  swipesFrom,
  useLikes,
} from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const D = app.discover.deck;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

// Women interested in women: only this file makes those, so other tests' members stay out.
const same = { gender: "woman", interestedIn: ["women"] } as const;
const tag = () => Math.random().toString(36).slice(2, 6);

/** A signed-in viewer in Yaba, and `n` people for her deck (also in Yaba). */
async function deckWith(page: Page, n: number) {
  const email = newEmail("deck");
  await signIn(page, email);
  const t = tag();
  // A unique name: other deck tests' viewers can turn up in this deck too.
  const me = await activateProfile(email, { ...same, firstName: `Me${t}`, area: "Yaba" });
  const names = Array.from({ length: n }, (_, i) => `Zee${t}${i}`);
  for (const firstName of names) await createMember({ firstName, ...same, area: "Yaba" });
  await page.goto(`${APP}/discover`);
  await expect(page.getByTestId("deck-card").first()).toBeVisible();
  return { me, names };
}
const topName = async (page: Page) =>
  (await page.locator("[data-testid=deck-card][data-top] h2").innerText()).split(",")[0]!;

/** A real touch swipe (touch events, as on a phone). */
async function touchSwipe(page: Page, dx: number) {
  const box = (await page.locator("[data-testid=deck-card][data-top]").boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 3;
  const cdp = await page.context().newCDPSession(page);
  const point = (px: number) => [{ x: px, y }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(x) });
  for (let i = 1; i <= 8; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(x + (dx * i) / 8),
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("swiping right likes the top card, once (touch on phones, → on a keyboard)", async ({
  page,
  isMobile,
}, testInfo) => {
  const { me } = await deckWith(page, 3);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `screenshots/discover-deck-${testInfo.project.name}.png` });
  const first = await topName(page);
  if (isMobile) await touchSwipe(page, 220);
  else await page.keyboard.press("ArrowRight");
  await expect.poll(() => topName(page), { timeout: 10_000 }).not.toBe(first);
  const likes = (await swipesFrom(me)).filter((s) => s.kind === "like");
  expect(likes).toHaveLength(1); // one like, even with a fast swipe
  // The buttons work too.
  const second = await topName(page);
  await page
    .getByRole("button", { name: D.likeName.replace("{name}", second), exact: true })
    .click();
  await expect.poll(() => topName(page)).not.toBe(second);
  expect((await swipesFrom(me)).filter((s) => s.kind === "like")).toHaveLength(2);
});

test("a short drag springs back; a pass can be rewound", async ({ page }) => {
  await deckWith(page, 3);
  const first = await topName(page);
  // A small drag: nothing happens.
  const box = (await page.locator("[data-testid=deck-card][data-top]").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, box.y + 100, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(await topName(page)).toBe(first);
  // Pass, then rewind: the same person is back on top.
  await page.getByRole("button", { name: D.passName.replace("{name}", first) }).click();
  await expect.poll(() => topName(page), { timeout: 10_000 }).not.toBe(first);
  await page.getByRole("button", { name: D.rewind }).click();
  await expect.poll(() => topName(page)).toBe(first);
});

test("after 50 likes today the like waits until midnight, passing still works", async ({
  page,
}) => {
  const { me } = await deckWith(page, 2);
  await useLikes(me, 50);
  const first = await topName(page);
  await page
    .getByRole("button", { name: D.likeName.replace("{name}", first), exact: true })
    .click();
  await expect(page.getByRole("status").filter({ hasText: D.limit })).toBeVisible();
  expect(await topName(page)).toBe(first); // the card stays
  // Dragging it right now springs it back into place (not left halfway, stamp showing).
  const card = page.locator("[data-testid=deck-card][data-top]");
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 1.2, box.y + 100, { steps: 6 });
  await page.mouse.up();
  await expect
    .poll(() => card.evaluate((el) => (el as HTMLElement).style.transform))
    .toBe("translateX(0px) rotate(0deg)");
  expect(await topName(page)).toBe(first);
  await page.getByRole("button", { name: D.passName.replace("{name}", first) }).click();
  await expect.poll(() => topName(page), { timeout: 10_000 }).not.toBe(first);
});

test("age never empties the deck; once you've seen everyone, a friendly empty note", async ({
  page,
}) => {
  const { me } = await deckWith(page, 1);
  await setAgeRange(me, 18, 19); // an old Discover filter: age is a soft preference in My Type now
  await page.reload();
  await expect(page.getByTestId("deck-card")).toHaveCount(1);
  const first = await topName(page);
  await page.getByRole("button", { name: D.passName.replace("{name}", first) }).click();
  await expect(page.getByTestId("deck-empty")).toContainText(D.emptyTitle);
  await expect(page.getByTestId("deck-empty")).not.toContainText("age range");
});

test("the deck has no serious accessibility problems and never scrolls sideways", async ({
  page,
}) => {
  await deckWith(page, 2);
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
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("tapping a card opens their whole scrapbook; you can like from inside", async ({ page }) => {
  const { me } = await deckWith(page, 2);
  const first = await topName(page);
  await page.locator("[data-testid=deck-card][data-top] article").click();
  const sheet = page.getByRole("dialog", { name: D.openProfile.replace("{name}", first) });
  await expect(sheet).toBeVisible();
  await expect(
    sheet.getByRole("heading", { name: new RegExp(`^${first}, \\d\\d$`) }),
  ).toBeVisible();
  await expect(sheet.getByText(`${first}'s answer 1.`)).toBeVisible();
  // Someone else's scrapbook never says "add your…".
  await expect(sheet.getByText(app.profile.addVoice)).toHaveCount(0);
  await expect(sheet.getByText(app.profile.addPhotos)).toHaveCount(0);
  await page.keyboard.press("Escape"); // back to the same card
  await expect(sheet).toBeHidden();
  expect(await topName(page)).toBe(first);
  await page.locator("[data-testid=deck-card][data-top] article").click();
  await sheet.getByRole("button", { name: D.like, exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect.poll(() => topName(page), { timeout: 10_000 }).not.toBe(first);
  expect((await swipesFrom(me)).map((s) => s.kind)).toEqual(["like"]);
});

test("a like with a note: they see your card first, with the note pinned on", async ({
  browser,
}) => {
  // B: the person who'll receive the note.
  const bPage = await (await browser.newContext()).newPage();
  const bEmail = newEmail("noted");
  await signIn(bPage, bEmail);
  const bName = `Bee${tag()}`;
  await activateProfile(bEmail, { ...same, firstName: bName, area: "Ikorodu" });
  // A finds B in her deck and sends a note. They're in Ikorodu, far from the other deck tests'
  // members in Yaba, so B comes up within the first few cards.
  const aPage = await (await browser.newContext()).newPage();
  const aEmail = newEmail("noter");
  await signIn(aPage, aEmail);
  const aName = `Ay${tag()}`;
  await activateProfile(aEmail, { ...same, firstName: aName, area: "Ikorodu" });
  await aPage.goto(`${APP}/discover`);
  for (let i = 0; i < 40; i++) {
    const top = await topName(aPage);
    if (top === bName) break;
    await aPage.getByRole("button", { name: D.passName.replace("{name}", top) }).click();
    await expect.poll(() => topName(aPage)).not.toBe(top); // wait for the pass to be saved
  }
  expect(await topName(aPage)).toBe(bName);
  await aPage.locator("[data-testid=deck-card][data-top] article").click();
  await aPage.getByRole("button", { name: D.likeNote }).click();
  const note = "Your jollof answer is correct. Suya on Saturday?";
  await aPage.getByLabel(D.noteLabel.replace("{name}", bName)).fill(note);
  await expect(aPage.getByText(D.noteCount.replace("{n}", String(note.length)))).toBeVisible();
  await aPage.getByRole("button", { name: D.sendLike }).click();
  await expect(aPage.getByRole("dialog")).toHaveCount(0);
  // B opens Discover: A is first, with the note.
  await bPage.goto(`${APP}/discover`);
  await expect.poll(() => topName(bPage)).toBe(aName);
  await expect(
    bPage.locator("[data-testid=deck-card][data-top]").getByTestId("deck-note"),
  ).toContainText(note);
});
