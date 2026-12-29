import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const C = app.chats;

async function clean(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

test("the chat list: last messages, and a countdown on a new match", async ({ page }, testInfo) => {
  await page.goto(`${APP}/chats/sample`);
  await expect(page.getByRole("heading", { level: 1, name: C.title })).toBeVisible();
  const list = page.getByRole("list", { name: C.title });
  const tolu = list.getByRole("link", { name: /Tolu/ });
  await expect(tolu).toContainText("See you Saturday then!");
  const chioma = list.getByRole("link", { name: /Chioma/ });
  await expect(chioma).toContainText(/\d+[dh] \d+[hm] left/);
  await expect(chioma).toContainText(C.sayHi);
  await clean(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `screenshots/chats-list-${testInfo.project.name}.png` });
});

test("a chat: bubbles, a safety tip on a money request, sending", async ({ page }, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/chats/sample-chat`);
  await expect(page.getByRole("heading", { level: 1, name: "Tolu" })).toBeVisible();
  const log = page.getByRole("log");
  await expect(log.getByText("Send me 5k for fuel abeg")).toBeVisible();
  await expect(log.getByText(app.safety.moneyTip)).toBeVisible();
  await expect(log.getByTestId("voice-note")).toContainText("0:24");
  const box = page.getByLabel(C.messageLabel.replace("{name}", "Tolu"));
  const send = page.getByRole("button", { name: C.send });
  await expect(send).toHaveCount(0); // empty: the round button is the mic, as on WhatsApp
  await box.fill("x".repeat(1001));
  await expect(page.getByText(C.tooLong)).toBeVisible();
  await expect(send).toBeDisabled();
  await expect(async () => {
    await box.fill("Haha, I'll pass on that. Suya on Saturday instead?");
    await send.click();
    await expect(log.getByText("Haha, I'll pass on that. Suya on Saturday instead?")).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
  await expect(box).toHaveValue("");
  await clean(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `screenshots/chat-thread-${testInfo.project.name}.png` });
  expect(calls).toEqual([]);
});

test("a brand-new chat suggests openers; tapping one fills the box (it doesn't send)", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/chats/sample-new`);
  await expect(page.getByRole("heading", { level: 1, name: "Chioma" })).toBeVisible();
  const ideas = page.getByRole("list", { name: C.openers.title });
  await expect(ideas.getByRole("button")).toHaveCount(3);
  const box = page.getByLabel(C.messageLabel.replace("{name}", "Chioma"));
  await expect(async () => {
    await ideas.getByRole("button", { name: /voice intro/ }).click();
    await expect(box).toHaveValue(C.openers.voice, { timeout: 1000 });
  }).toPass();
  await expect(
    page.getByRole("log").getByRole("listitem").filter({ hasText: C.openers.voice }),
  ).toHaveCount(0);
  await clean(page);
  expect(calls).toEqual([]);
});

test("report or block from a chat: 7 reasons, a note, also block", async ({ page }) => {
  const S = app.safety;
  await page.goto(`${APP}/chats/sample-chat`);
  await expect(async () => {
    await page.getByRole("button", { name: S.menu }).click();
    await expect(
      page.getByRole("dialog", { name: S.reportTitle.replace("{name}", "Tolu") }),
    ).toBeVisible({ timeout: 1000 });
  }).toPass();
  const sheet = page.getByRole("dialog", { name: S.reportTitle.replace("{name}", "Tolu") });
  await sheet.getByRole("button", { name: S.reportTitle.replace("{name}", "Tolu") }).click();
  await expect(sheet.getByRole("radio")).toHaveCount(7);
  await expect(
    sheet.getByRole("checkbox", { name: S.alsoBlock.replace("{name}", "Tolu") }),
  ).toBeChecked();
  await sheet.getByRole("button", { name: S.send }).click();
  await sheet.getByLabel(S.noteLabel).fill("Kept after the error");
  await sheet.getByRole("checkbox", { name: S.alsoBlock.replace("{name}", "Tolu") }).uncheck();
  await sheet.getByRole("button", { name: S.send }).click();
  await expect(sheet.getByRole("alert")).toHaveText(S.needReason);
  // A refused submit keeps what was typed and chosen.
  await expect(sheet.getByLabel(S.noteLabel)).toHaveValue("Kept after the error");
  await expect(
    sheet.getByRole("checkbox", { name: S.alsoBlock.replace("{name}", "Tolu") }),
  ).not.toBeChecked();
  await sheet.getByRole("radio", { name: S.reasons.danger }).check();
  await sheet.getByLabel(S.noteLabel).fill("He keeps asking where I live.");
  await expect(sheet.getByText(S.noteCount.replace("{n}", "29"))).toBeVisible();
  await clean(page);
  await sheet.getByRole("button", { name: S.send }).click();
  await expect(sheet.getByRole("status")).toContainText(S.sentUrgent);
});

test("a quiet chat offers a game card", async ({ page }, testInfo) => {
  const G = app.chats.games;
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/chats/sample-quiet`);
  const card = page.getByRole("region", { name: G.title });
  await expect(card).toBeVisible();
  const prompt = card.getByTestId("game-prompt");
  const first = await prompt.innerText();
  expect(G.prompts).toContain(first);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `screenshots/chat-quiet-${testInfo.project.name}.png` });
  await card.getByRole("button", { name: G.another }).click();
  await expect(prompt).not.toHaveText(first);
  const second = await prompt.innerText();
  await card.getByRole("button", { name: G.send }).click();
  const box = page.getByLabel(C.messageLabel.replace("{name}", "Tolu"));
  await expect(box).toHaveValue(second);
  await expect(card).toBeVisible(); // filled, not sent
  await clean(page);
  await page.getByRole("button", { name: C.send, exact: true }).click();
  await expect(page.getByRole("log").getByText(second)).toBeVisible();
  await expect(card).toBeHidden();
  expect(calls).toEqual([]);
});
