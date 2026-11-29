import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const GALLERY = "http://app.localhost:3000/design";

test.describe("design system gallery", () => {
  test("shows every component variant", async ({ page }) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("heading", { level: 1, name: "Design system" })).toBeVisible();
    for (const name of ["Primary", "Secondary", "Ghost", "Gold"]) {
      await expect(page.getByRole("button", { name, exact: true }).first()).toBeVisible();
    }
    await expect(page.getByLabel("Phone number").first()).toBeVisible();
    await expect(page.getByText("Enter an 11-digit Nigerian number")).toBeVisible();
    await expect(page.getByRole("article", { name: "Temi, 27" })).toBeVisible();
    await expect(page.getByText("82% compatible").first()).toBeVisible();
    await expect(page.getByText("Party jollof, no contest.")).toBeVisible();
    await expect(
      page.getByRole("note").filter({ hasText: "never need to send money" }),
    ).toBeVisible();
  });

  test("shows the doodle wallpaper in both colourways, and chats sit on it", async ({ page }) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("heading", { level: 2, name: "Wallpaper" })).toBeVisible();
    const bg = (id: string) =>
      page.getByTestId(id).evaluate((el) => getComputedStyle(el, "::before").backgroundImage); // the drifting layer
    expect(await bg("wallpaper-light")).toContain("doodles-light");
    expect(await bg("wallpaper-dark")).toContain("doodles-dark");
    expect(await bg("chat-backdrop")).toContain("doodles-light");
  });

  test("buttons are taped labels: tilted, held on with gold tape; quiet buttons get a dashed underline", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const main = page.getByRole("button", { name: "Primary", exact: true }).first();
    const look = await main.evaluate((el) => {
      const s = getComputedStyle(el);
      const tape = getComputedStyle(el, "::before");
      return {
        rotate: s.rotate,
        transform: s.transform,
        tape: tape.content,
        tapeBg: tape.backgroundColor,
      };
    });
    expect(look.rotate !== "none" || look.transform !== "none", "tilted").toBe(true);
    expect(look.tape).not.toBe("none");
    expect(look.tapeBg, "the tape is painted").not.toBe("rgba(0, 0, 0, 0)");
    const quiet = page.getByRole("button", { name: "Ghost", exact: true }).first();
    expect(await quiet.evaluate((el) => getComputedStyle(el).borderBottomStyle)).toBe("dashed");
  });

  test("has no serious accessibility violations", async ({ page }) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("heading", { level: 1, name: "Design system" })).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
  });

  test("every button and link is at least 44×44px", async ({ page }) => {
    await page.goto(GALLERY);
    const targets = page.locator("main").locator("button, a");
    const count = await targets.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const box = await targets.nth(i).boundingBox();
      const label = (await targets.nth(i).textContent())?.trim();
      expect(box, `target "${label}" has no box`).not.toBeNull();
      expect(box!.height, `"${label}" height`).toBeGreaterThanOrEqual(44);
      expect(box!.width, `"${label}" width`).toBeGreaterThanOrEqual(44);
    }
  });

  test("turns off animation for people who prefer reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(GALLERY);
    const duration = await page
      .getByRole("button", { name: "Primary", exact: true })
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(duration)).toBeLessThanOrEqual(0.001);
  });

  test("looks right (screenshot)", async ({ page }, testInfo) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("heading", { level: 1, name: "Design system" })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
    await page.screenshot({
      path: `screenshots/design-${testInfo.project.name}.png`,
      fullPage: true,
    });
  });
});
