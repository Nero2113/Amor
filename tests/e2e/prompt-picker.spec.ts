import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";
import { choosePrompt } from "./support/prompts";

const P = app.onboarding.steps.prompts;

test("prompts are picked from a sheet of sticky notes, not a dropdown (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/design/prompts`);
  await expect(page.locator("select")).toHaveCount(0);
  const note1 = page.getByTestId("sticky-note").nth(0);

  await note1.getByRole("button", { name: new RegExp(P.numbered.replace("{n}", "1")) }).click();
  const sheet = page.getByRole("dialog", { name: P.pickTitle.replace("{n}", "1") });
  await expect(sheet).toBeVisible();
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  await page.screenshot({ path: `screenshots/prompt-picker-${testInfo.project.name}.png` });
  await sheet.getByRole("button", { name: "My toxic trait is…" }).click();
  await expect(sheet).toBeHidden();
  await expect(note1).toContainText("My toxic trait is…");
  await expect(page.getByLabel(`${P.answer} 1`)).toBeFocused();
  // With a prompt chosen, each button's name still matches what it shows (voice control).
  const named = await new AxeBuilder({ page }).withRules(["label-content-name-mismatch"]).analyze();
  expect(named.violations).toEqual([]);

  // A prompt used on one note is greyed out for the others.
  await page
    .getByTestId("sticky-note")
    .nth(1)
    .getByRole("button", { name: new RegExp(P.numbered.replace("{n}", "2")) })
    .click();
  const sheet2 = page.getByRole("dialog", { name: P.pickTitle.replace("{n}", "2") });
  await expect(sheet2.getByRole("button", { name: /My toxic trait is…/ })).toBeDisabled();
  await choosePrompt(page, 2, 1, { alreadyOpen: true });
  await expect(page.locator('input[name="prompt2"]')).not.toHaveValue("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("one prompt can be a question you write yourself (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/prompts`);
  await page
    .getByTestId("sticky-note")
    .nth(0)
    .getByRole("button", { name: new RegExp(P.numbered.replace("{n}", "1")) })
    .click();
  const sheet = page.getByRole("dialog", { name: P.pickTitle.replace("{n}", "1") });
  await sheet.getByRole("button", { name: new RegExp(P.writeOwn) }).click();
  await expect(sheet).toBeHidden();
  const question = page.getByLabel(P.ownLabel.replace("{n}", "1"));
  await expect(question).toBeFocused();
  await question.fill("Best place for small chops?");
  await expect(page.locator('input[name="prompt1"]')).toHaveValue("own");
  // Only one of your own: note 2's sheet greys it out.
  await page
    .getByTestId("sticky-note")
    .nth(1)
    .getByRole("button", { name: new RegExp(P.numbered.replace("{n}", "2")) })
    .click();
  await expect(
    page
      .getByRole("dialog", { name: P.pickTitle.replace("{n}", "2") })
      .getByRole("button", { name: new RegExp(P.writeOwn) }),
  ).toBeDisabled();
});
