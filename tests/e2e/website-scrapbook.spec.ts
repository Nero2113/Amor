import { expect, test } from "@playwright/test";

const SITE = "http://localhost:3000";

test.describe("website scrapbook touches (PC and phone)", () => {
  test("the home hero is a taped polaroid collage that floats", async ({ page }) => {
    await page.goto(`${SITE}/`);
    const collage = page.getByTestId("hero-collage");
    await expect(collage.getByTestId("polaroid")).toHaveCount(2);
    await expect(collage.getByText("Temi, 27")).toBeVisible(); // written on the polaroid
    await expect(collage.getByTestId("sticky-note")).toBeVisible();
    await expect(collage.getByText("82% compatible")).toBeVisible();
  });

  test("cards are taped notes with a playful tilt", async ({ page }) => {
    for (const path of ["/", "/safety"]) {
      await page.goto(`${SITE}${path}`);
      const cards = page.getByTestId("note-card").filter({ visible: true });
      expect(await cards.count(), path).toBeGreaterThan(2);
      const looks = await cards.evaluateAll((els) =>
        els.map((e) => ({
          tape: getComputedStyle(e, "::before").content,
          rotate: getComputedStyle(e).rotate,
        })),
      );
      for (const l of looks) expect(l.tape, `${path} card tape`).not.toBe("none");
      expect(
        looks.some((l) => l.rotate !== "none" && l.rotate !== "0deg"),
        `${path}: some cards are tilted`,
      ).toBe(true);
    }
  });

  test("the steps are sticky notes with hand-drawn numbers", async ({ page }) => {
    await page.goto(`${SITE}/`);
    const notes = page.getByTestId("step-note");
    await expect(notes).toHaveCount(5);
    const bgs = await notes.evaluateAll((els) =>
      els.map((e) => getComputedStyle(e).backgroundColor),
    );
    expect(new Set(bgs).size, "two sticky-note colours").toBe(2);
  });

  test("page titles get a coral doodle underline that draws itself in", async ({ page }) => {
    await page.goto(`${SITE}/safety`);
    const line = page.getByTestId("page-hero").getByTestId("doodle-underline").locator("path");
    await expect(line).toBeVisible();
    expect(await line.evaluate((e) => getComputedStyle(e).animationName)).toBe("draw");
  });

  test("'See how it works' is a quiet link with a dashed underline", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.startsWith("mobile"), "desktop only link");
    await page.goto(`${SITE}/`);
    const link = page.getByRole("link", { name: "See how it works" });
    expect(await link.evaluate((e) => getComputedStyle(e).borderBottomStyle)).toBe("dashed");
  });
});
