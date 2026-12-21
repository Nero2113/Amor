import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const D = app.discover.deck;
const V = app.photos.viewer;

test("the Discover preview never likes or passes anyone real (no server calls)", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(top).toContainText("Chioma");
  await page.getByRole("button", { name: D.passName.replace("{name}", "Chioma") }).click();
  await expect(top).toContainText("Tolu");
  await page.getByRole("button", { name: D.rewind }).click();
  await expect(top).toContainText("Chioma");
  await page
    .getByRole("button", { name: D.likeName.replace("{name}", "Chioma"), exact: true })
    .click();
  await expect(top).toContainText("Tolu");
  await page.waitForTimeout(500);
  expect(calls).toEqual([]);
});

test("holding → likes one person, not everyone after them", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(top).toContainText("Chioma");
  // The first press can land before the page is ready: press until it takes, then hold.
  await expect(async () => {
    await page.keyboard.up("ArrowRight");
    await page.keyboard.down("ArrowRight");
    await expect(top).toContainText("Tolu", { timeout: 500 });
  }).toPass();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.down("ArrowRight"); // the key is still held: these are repeats
    await page.waitForTimeout(100);
  }
  await page.keyboard.up("ArrowRight");
  await expect(top).toContainText("Tolu");
});

test("the full profile: every photo big, loves, prompts; decide from inside", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(top).toContainText("Chioma");
  const sheet = page.getByRole("dialog", { name: D.openProfile.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: D.seeProfile.replace("{name}", "Chioma") }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  const full = sheet.getByTestId("full-profile");
  await expect(full.getByRole("heading", { name: "Chioma, 27" })).toBeVisible();
  await expect(full.getByText(V.label.replace("{n}", "1").replace("{total}", "2"))).toBeVisible();
  await expect(
    full.getByRole("list", { name: app.profile.loves }).getByRole("listitem"),
  ).toHaveCount(3);
  await expect(full.getByTestId("sticky-note")).toHaveCount(3);
  // Flip through the photos: buttons, and ← / → (which don't swipe the deck behind).
  await full.getByRole("button", { name: V.next }).click();
  await expect(full.getByText(V.label.replace("{n}", "2").replace("{total}", "2"))).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(full.getByText(V.label.replace("{n}", "1").replace("{total}", "2"))).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(full.getByText(V.label.replace("{n}", "2").replace("{total}", "2"))).toBeVisible();
  await expect(sheet).toBeVisible();
  // A photo opens edge to edge; Escape closes just that.
  await full.getByRole("button", { name: V.open.replace("{name}", "Chioma, photo 2") }).click();
  const viewer = page.getByRole("dialog", { name: "Chioma, photo 2" });
  await expect(viewer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(sheet).toBeVisible();
  // Looks right and fits.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/full-profile-${testInfo.project.name}.png` });
  const r = await new AxeBuilder({ page }).include("dialog[open]").analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  // Like from inside: the sheet closes and the next person is on top.
  await sheet.getByRole("button", { name: D.like, exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(top).toContainText("Tolu");
  expect(calls).toEqual([]);
});

test("someone with one photo and nothing else: no arrows, no empty sections", async ({ page }) => {
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  for (const name of ["Chioma", "Tolu"]) {
    await expect(top).toContainText(name);
    await expect(async () => {
      await page.getByRole("button", { name: D.passName.replace("{name}", name) }).click();
      await expect(top).not.toContainText(name, { timeout: 1000 });
    }).toPass();
  }
  await expect(top).toContainText("Ngozi");
  await page.getByRole("button", { name: D.seeProfile.replace("{name}", "Ngozi") }).click();
  const full = page.getByRole("dialog").getByTestId("full-profile");
  await expect(full.getByRole("heading", { name: "Ngozi, 31" })).toBeVisible();
  await expect(full.getByRole("button", { name: V.next })).toHaveCount(0);
  await expect(full.getByText(/Photo \d of/)).toHaveCount(0);
  await expect(full.getByRole("list", { name: app.profile.hates })).toHaveCount(0);
  await expect(full.getByTestId("sticky-note")).toHaveCount(0);
  await expect(full.getByText(app.profile.addVoice)).toHaveCount(0);
});

test("photo arrows keep keyboard focus; a mouse swipe flips without opening the photo", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "mouse and keyboard");
  await page.goto(`${APP}/discover/sample`);
  const sheet = page.getByRole("dialog", { name: D.openProfile.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: D.seeProfile.replace("{name}", "Chioma") }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  const full = sheet.getByTestId("full-profile");
  const count = (n: number) => V.label.replace("{n}", String(n)).replace("{total}", "2");
  // Keyboard: Next to the last photo; focus stays on a carousel button, not lost.
  await full.getByRole("button", { name: V.next }).focus();
  await page.keyboard.press("Enter");
  await expect(full.getByText(count(2))).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BUTTON");
  expect(
    await page.evaluate(
      () => document.activeElement?.closest("[aria-roledescription=carousel]") !== null,
    ),
  ).toBe(true);
  // Mouse swipe right → back to photo 1, and the edge-to-edge viewer stays closed.
  const photo = full.getByRole("button", { name: V.open.replace("{name}", "Chioma, photo 2") });
  const box = (await photo.boundingBox())!;
  // Swiping past the last photo: nothing to flip to, and the photo doesn't open either.
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog", { name: /Chioma, photo/ })).toHaveCount(0);
  await expect(full.getByText(count(2))).toBeVisible();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(full.getByText(count(1))).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog", { name: /Chioma, photo/ })).toHaveCount(0);
});

test("a note asking for money comes with a safety tip", async ({ page }) => {
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top]");
  await expect(top.locator("h2")).toContainText("Chioma");
  await expect(top.getByText(app.safety.moneyTip)).toHaveCount(0); // an ordinary note: no tip
  await expect(async () => {
    await page.getByRole("button", { name: D.passName.replace("{name}", "Chioma") }).click();
    await expect(top.locator("h2")).toContainText("Tolu", { timeout: 1000 });
  }).toPass();
  await expect(top.getByTestId("deck-note")).toContainText("5k");
  await expect(top.getByText(app.safety.moneyTip)).toBeVisible();
});

test("cards show compatibility, Your type and Super Likes (and nothing when unknown)", async ({
  page,
}) => {
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top]");
  await expect(top.locator("h2")).toContainText("Chioma");
  await expect(top.getByText(D.compat.replace("{n}", "82"))).toBeVisible();
  await expect(top.getByText(D.yourType, { exact: true })).toBeVisible();
  // Her full profile says what you agree on.
  await expect(async () => {
    await page.getByRole("button", { name: D.seeProfile.replace("{name}", "Chioma") }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(
    page.getByRole("dialog").getByText(D.why.replace("{list}", "kids and family")),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: D.passName.replace("{name}", "Chioma") }).click();
  await expect(top.locator("h2")).toContainText("Tolu");
  await expect(top.getByText(D.superLiked)).toBeVisible();
  await page.getByRole("button", { name: D.passName.replace("{name}", "Tolu") }).click();
  await expect(top.locator("h2")).toContainText("Ngozi");
  await expect(top.getByText(/% compatible/)).toHaveCount(0);
  await expect(top.getByText(D.yourType, { exact: true })).toHaveCount(0);
});

test("⭐ Super Like: a button and ↑, one a day, nothing saved in the preview", async ({
  page,
  isMobile,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(top).toContainText("Chioma");
  await page.screenshot({ path: `screenshots/super-like-${testInfo.project.name}.png` });
  await expect(async () => {
    await page.getByRole("button", { name: D.superLikeName.replace("{name}", "Chioma") }).click();
    await expect(top).toContainText("Tolu", { timeout: 1000 });
  }).toPass();
  // The second one that day is refused, and the card stays.
  if (isMobile) {
    await page.getByRole("button", { name: D.superLikeName.replace("{name}", "Tolu") }).click();
  } else {
    await page.keyboard.press("ArrowUp");
  }
  await expect(page.getByRole("status").filter({ hasText: D.superLimit })).toBeVisible();
  await expect(top).toContainText("Tolu");
  // Plain likes still work.
  await page
    .getByRole("button", { name: D.likeName.replace("{name}", "Tolu"), exact: true })
    .click();
  await expect(top).toContainText("Ngozi");
  await page.waitForTimeout(500);
  expect(calls).toEqual([]);
});

test("↑ Super Likes the top card", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard");
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  await expect(top).toContainText("Chioma");
  await expect(async () => {
    await page.keyboard.press("ArrowUp");
    await expect(top).toContainText("Tolu", { timeout: 500 });
  }).toPass();
});

test("Super Like from the full profile, with a note", async ({ page }, testInfo) => {
  await page.goto(`${APP}/discover/sample`);
  const top = page.locator("[data-testid=deck-card][data-top] h2");
  const sheet = page.getByRole("dialog", { name: D.openProfile.replace("{name}", "Chioma") });
  await expect(async () => {
    await page.getByRole("button", { name: D.seeProfile.replace("{name}", "Chioma") }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(sheet.getByRole("button", { name: D.superLike, exact: true })).toBeVisible();
  await page.screenshot({ path: `screenshots/super-like-sheet-${testInfo.project.name}.png` });
  await sheet.getByRole("button", { name: D.likeNote }).click();
  const note = page.getByRole("dialog", { name: D.noteTitle });
  await note.getByRole("textbox").fill("Party jollof, agreed.");
  await note.getByRole("button", { name: D.sendSuper }).click();
  await expect(note).toBeHidden();
  await expect(top).toContainText("Tolu");
});

test("Top Picks: a board above the deck; decide on a pick from its profile", async ({
  page,
}, testInfo) => {
  const T = app.discover.topPicks;
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/discover/sample`);
  const board = page.getByRole("region", { name: T.title });
  await expect(board.getByRole("listitem")).toHaveCount(5);
  await expect(board.getByText("91%")).toBeVisible();
  await board.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `screenshots/top-picks-${testInfo.project.name}.png` });
  const sheet = page.getByRole("dialog", { name: D.openProfile.replace("{name}", "Bisi") });
  await expect(async () => {
    await board.getByRole("button", { name: T.open.replace("{name}", "Bisi") }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await sheet.getByRole("button", { name: D.like, exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(board.getByRole("listitem")).toHaveCount(4);
  await expect(board.getByText("Bisi")).toHaveCount(0);
  // The deck is untouched.
  await expect(page.locator("[data-testid=deck-card][data-top] h2")).toContainText("Chioma");
  await new AxeBuilder({ page })
    .include("main")
    .analyze()
    .then((r) => expect(r.violations).toEqual([]));
  await page.waitForTimeout(300);
  expect(calls).toEqual([]);
});

test("dates and mixers sit right on Discover, above the deck (preview)", async ({
  page,
}, testInfo) => {
  const P = app.discover.plans;
  await page.goto(`${APP}/discover/sample`);
  const plans = page.getByRole("region", { name: P.title });
  await expect(plans).toBeVisible();
  await expect(plans.getByRole("link", { name: new RegExp(P.date) })).toHaveAttribute(
    "href",
    "/chats?plan=1",
  );
  await expect(plans.getByRole("link", { name: new RegExp(P.mixer) })).toHaveAttribute(
    "href",
    "/events",
  );
  await expect(plans).toContainText("Lagos");
  const deck = page.getByRole("region", { name: app.discover.deck.label });
  expect((await plans.boundingBox())!.y).toBeLessThan((await deck.boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `screenshots/discover-plans-${testInfo.project.name}.png` });
});
