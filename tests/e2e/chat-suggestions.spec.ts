import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const C = app.chats;

test("the chat's suggestions can be hidden, and stay hidden for that chat (preview)", async ({
  page,
  browser,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-new`);
  const prompts = page.getByText(C.prompts.start.replace("{name}", "Chioma"));
  const ideas = page.getByRole("list", { name: C.openers.title });
  await expect(prompts).toBeVisible();
  await expect(ideas).toBeVisible();

  await page.getByRole("button", { name: C.suggestions.hide }).click();
  await expect(prompts).toHaveCount(0);
  await expect(ideas).toHaveCount(0);
  await expect(page.getByRole("log")).toBeVisible();
  await page.screenshot({
    path: `screenshots/chat-suggestions-hidden-${testInfo.project.name}.png`,
  });

  // Remembered on this device for this chat.
  await page.reload();
  await expect(page.getByRole("log")).toBeVisible();
  await expect(page.getByRole("list", { name: C.openers.title })).toHaveCount(0);

  // Someone else's phone (or a fresh browser) still sees them.
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto(`${APP}/chats/sample-new`);
  await expect(fresh.getByRole("list", { name: C.openers.title })).toBeVisible();
});
