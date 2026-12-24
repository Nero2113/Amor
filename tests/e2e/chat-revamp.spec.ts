import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const C = app.chats;
const T = app.dates;
const serious = async (page: Page) => {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  return (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
};

test("one header with their name; day separators; ticks on your messages (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: C.back })).toBeVisible();
  await expect(header.getByRole("heading", { name: "Tolu" })).toBeVisible();
  await expect(header.getByRole("button", { name: T.planButton })).toBeVisible();
  const log = page.getByRole("log");
  // The preview's messages are from the last 2 hours: just after midnight in Lagos they're "Yesterday".
  await expect(
    log.getByRole("separator", { name: new RegExp(`^(${C.today}|${C.yesterday})$`) }).first(),
  ).toBeVisible();
  await expect(log.getByLabel(C.ticks.read).first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `screenshots/chat-${testInfo.project.name}.png` });
});

test("reply to a message, react to it, and delete your own for everyone (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const log = page.getByRole("log");
  const theirs = log.getByRole("listitem").filter({ hasText: "Suya" }).first();
  await theirs.getByRole("button", { name: C.options }).click();
  const menu = page.getByRole("menu", { name: C.options });
  await menu.getByRole("menuitem", { name: C.reply }).click();
  await expect(page.getByTestId("replying")).toContainText("Suya");
  await page.getByLabel(C.messageLabel.replace("{name}", "Tolu")).fill("Yes please!");
  await page.getByRole("button", { name: C.send }).click();
  const mine = log.getByRole("listitem").filter({ hasText: "Yes please!" });
  await expect(mine.getByTestId("quote")).toContainText("Suya");

  await theirs.getByRole("button", { name: C.options }).click();
  await page
    .getByRole("menu", { name: C.options })
    .getByRole("menuitemradio", { name: "❤️" })
    .click();
  await expect(theirs.getByTestId("reactions")).toContainText("❤️");

  await mine.getByRole("button", { name: C.options }).click();
  await page
    .getByRole("menu", { name: C.options })
    .getByRole("menuitem", { name: C.deleteEveryone })
    .click();
  await expect(log.getByText(C.messageDeleted)).toBeVisible();
});

test("attach a photo: preview with a caption, then it's in the chat (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const sheet = page.getByRole("dialog", { name: C.attachTitle });
  // The first pick can land before the page is ready: try again until the preview opens
  // (clearing first, or picking the same file again isn't a change).
  await expect(async () => {
    await page.getByTestId("attach-input").setInputFiles([]);
    await page.getByTestId("attach-input").setInputFiles("public/samples/palm-tall.jpg");
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await sheet.getByLabel(C.caption).fill("Sunset at Elegushi");
  await sheet.getByRole("button", { name: C.send }).click();
  await expect(
    page.getByRole("log").getByRole("img", { name: /Sunset at Elegushi/ }),
  ).toBeVisible();
});

test("a planned date: a slim bar on top, the card in the conversation, and the chat stays usable (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-date`);
  const bar = page.getByTestId("date-bar");
  await expect(bar).toBeVisible();
  expect((await bar.boundingBox())!.height).toBeLessThan(72); // slim, never the whole top of the screen
  await expect(page.getByRole("log").getByTestId("date-card")).toBeVisible();
  const box = page.getByLabel(C.messageLabel.replace("{name}", "Chioma"));
  await expect(box).toBeInViewport();
  expect(await serious(page)).toEqual([]);
  await page.screenshot({ path: `screenshots/chat-date-${testInfo.project.name}.png` });
});
