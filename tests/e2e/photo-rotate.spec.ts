import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const P = app.onboarding.steps.photos;
const E = app.photos.editor;

const shape = (page: import("@playwright/test").Page) =>
  page
    .getByTestId("crop-stage")
    .locator("img")
    .evaluate((img: HTMLImageElement) =>
      img.complete && img.naturalWidth
        ? img.naturalWidth > img.naturalHeight
          ? "landscape"
          : "portrait"
        : "loading",
    );

test("a photo can be turned a quarter at a time in the darkroom (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/photos`);
  await page.getByRole("button", { name: P.editLabel.replace("{n}", "1") }).click();
  await expect.poll(() => shape(page)).toBe("landscape"); // the sample lagoon is 1600 × 900
  await page.getByRole("button", { name: E.rotate }).click();
  await expect.poll(() => shape(page)).toBe("portrait");
  await page.getByRole("button", { name: E.rotate }).click();
  await expect.poll(() => shape(page)).toBe("landscape");
});
