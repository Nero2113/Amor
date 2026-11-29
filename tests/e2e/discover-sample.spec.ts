import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const D = app.discover.deck;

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
  await page.getByRole("button", { name: D.likeName.replace("{name}", "Chioma") }).click();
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
