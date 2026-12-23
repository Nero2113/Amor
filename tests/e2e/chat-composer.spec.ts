import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const C = app.chats;

for (const width of [360, 390, 1440]) {
  test(`the chat box is laid out like WhatsApp and the message field gets the room (${width}px, preview)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${APP}/chats/sample-chat`);
    const box = page.getByLabel(C.messageLabel.replace("{name}", "Tolu"));
    await expect(box).toBeVisible();
    // Emoji, the field and the paperclip share one rounded pill.
    const pill = page.getByTestId("composer-pill");
    await expect(pill.getByRole("button", { name: C.emoji.open })).toBeVisible();
    await expect(pill.getByRole("button", { name: C.attach })).toBeVisible();
    // The field is wide enough for "Write a message" on one line.
    const field = (await box.boundingBox())!;
    expect(field.width).toBeGreaterThanOrEqual(Math.min(width * 0.42, 500));
    expect(field.height).toBeLessThan(60);
    // Empty: the round button is the mic. Typing: it becomes Send.
    await expect(page.getByRole("button", { name: C.record })).toBeVisible();
    await expect(page.getByRole("button", { name: C.send })).toHaveCount(0);
    await box.fill("Suya on Saturday?");
    await expect(page.getByRole("button", { name: C.send })).toBeEnabled();
    await expect(page.getByRole("button", { name: C.record })).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).include("form").analyze()).violations).toEqual([]);
    await page.screenshot({ path: `test-results/composer-${width}.png` });
  });
}
