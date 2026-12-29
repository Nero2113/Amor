import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const P = app.onboarding.steps.photos;
const C = app.clips;
const fill = (s: string, n: number) => s.replace("{n}", String(n));
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);

test("photo board: clips go in frames 2-6, play muted on a loop, and can be removed (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/design/photos`);
  const board = page.getByTestId("photo-board");
  // Frame 1 is the main photo: never a clip.
  await expect(board.getByRole("button", { name: fill(P.addClipLabel, 1) })).toHaveCount(0);
  await expect(board.getByRole("button", { name: fill(P.addClipLabel, 3) })).toBeVisible();
  const clip = board.locator('[data-frame="4"] video');
  await expect(clip).toHaveJSProperty("muted", true);
  await expect(clip).toHaveJSProperty("loop", true);
  await expect(clip).toHaveAttribute("playsinline", "");
  await expect(board.getByRole("button", { name: fill(P.removeClipLabel, 4) })).toBeVisible();
  // The frames drop in one after another: check contrast once they've landed.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .map((a) => (a.effect?.getTiming().iterations === Infinity ? null : a.finished)),
    ),
  );
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `screenshots/clips-board-${testInfo.project.name}.png` });
});

test("a clip over 15 seconds is refused on the phone, before uploading (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/design/photos`);
  await page.getByTestId("clip-input").setInputFiles("tests/fixtures/video/long.mp4");
  await expect(page.getByRole("alert").filter({ hasText: P.videoTooLong })).toBeVisible();
});

test("profiles play clips muted; tap for sound (preview)", async ({ page }, testInfo) => {
  await page.goto(`${APP}/profile/sample`);
  const clip = page.getByTestId("scrapbook").locator("video");
  await expect(clip).toHaveJSProperty("muted", true);
  const sound = page.getByRole("button", { name: C.sound });
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect(clip).toHaveJSProperty("muted", false);
  expect(await serious(page)).toEqual([]);
  await page.screenshot({
    path: `screenshots/clips-profile-${testInfo.project.name}.png`,
    fullPage: true,
  });
});
