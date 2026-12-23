import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const C = app.chats;

// Chromium's fake microphone (a test tone), so a voice note can really be recorded.
test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  permissions: ["microphone"],
});

test("recording a voice note survives the typing box stepping aside (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/chats/sample-chat`);
  await page.getByRole("button", { name: C.record }).click();
  await expect(page.getByRole("status").filter({ hasText: /Recording/ })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: C.stopRecording }).click();
  await page.getByRole("button", { name: /Send voice note \(0:0\d\)/ }).click();
  await expect(page.getByRole("log").getByTestId("voice-note").last()).toBeVisible();
  // Back to the typing box afterwards.
  await expect(page.getByLabel(C.messageLabel.replace("{name}", "Tolu"))).toBeVisible();
});
