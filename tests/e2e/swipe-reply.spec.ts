import { expect, test } from "@playwright/test";

const APP = "http://app.localhost:3000";

test("swipe a message right to reply: it follows the finger, shows an arrow, then the reply is ready (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const bubble = page.locator("li[id^='m-'] [data-swipe]").first();
  await bubble.scrollIntoViewIfNeeded();
  const box = (await bubble.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 10, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, y + 2, { steps: 4 });
  await page.mouse.move(box.x + 90, y + 3, { steps: 4 });
  await expect(bubble).toHaveAttribute("style", /translateX\((5[6-9]|[6-8]\d)/);
  await expect(page.getByTestId("swipe-arrow").first()).toHaveAttribute("data-ready", "true");
  await page.mouse.up();
  await expect(page.getByTestId("replying")).toBeVisible();
  await expect(page.getByRole("textbox").last()).toBeFocused();
  await expect(bubble).not.toHaveAttribute("style", /translateX\([1-9]/);
});

test("a short or up-and-down drag doesn't start a reply (preview)", async ({ page }) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const bubble = page.locator("li[id^='m-'] [data-swipe]").first();
  await bubble.scrollIntoViewIfNeeded();
  const box = (await bubble.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 10, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 30, y + 2, { steps: 3 });
  await page.mouse.up();
  await page.mouse.move(box.x + 10, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 14, y + 60, { steps: 4 });
  await page.mouse.move(box.x + 100, y + 70, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId("replying")).toHaveCount(0);
});
