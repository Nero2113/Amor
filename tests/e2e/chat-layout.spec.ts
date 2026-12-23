import { expect, test, type Page } from "@playwright/test";

const APP = "http://app.localhost:3000";

/** Left and right edges of the header's content, the message column and the typing box. */
async function edges(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element | null | undefined): [number, number] => {
      const b = el!.getBoundingClientRect();
      return [Math.round(b.left), Math.round(b.right)];
    };
    const header = document.querySelector("header")!;
    const first = header.querySelector("a, button")!;
    const last = [...header.querySelectorAll("a, button")].at(-1)!;
    return {
      header: [r(first)[0], r(last)[1]] as [number, number],
      log: r(document.querySelector('[role="log"] ol')),
      box: [
        r(document.querySelector("form button"))[0],
        r([...document.querySelectorAll("form button")].at(-1))[1],
      ] as [number, number],
    };
  });
}

test("on wide and narrow screens the chat's top bar, messages and typing box line up, also while resizing (preview)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1300, height: 760 });
  await page.goto(`${APP}/chats/sample-chat`);
  await expect(page.getByRole("log")).toBeVisible();
  for (const width of [1300, 1100, 900, 700, 420]) {
    await page.setViewportSize({ width, height: 760 });
    await expect(async () => {
      const e = await edges(page);
      // Everything sits in the same column (a little leeway for the bars' own padding).
      expect(Math.abs(e.header[0] - e.log[0])).toBeLessThanOrEqual(24);
      expect(Math.abs(e.header[1] - e.log[1])).toBeLessThanOrEqual(24);
      expect(Math.abs(e.box[0] - e.log[0])).toBeLessThanOrEqual(24);
      expect(Math.abs(e.box[1] - e.log[1])).toBeLessThanOrEqual(24);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
    }).toPass({ timeout: 3000 });
  }
});
