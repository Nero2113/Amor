import type { Page } from "@playwright/test";
import app from "../../../src/content/app.json";

const P = app.onboarding.steps.prompts;

/** Pick the `index`-th free prompt (0-based) for sticky note `n` from the prompt sheet. */
export async function choosePrompt(
  page: Page,
  n: number,
  index: number,
  opts?: { alreadyOpen?: boolean },
) {
  if (!opts?.alreadyOpen)
    await page
      .getByTestId("sticky-note")
      .nth(n - 1)
      .getByRole("button", { name: new RegExp(P.numbered.replace("{n}", String(n))) })
      .click();
  const sheet = page.getByRole("dialog", { name: P.pickTitle.replace("{n}", String(n)) });
  await sheet.locator("button[data-prompt]:not([disabled])").nth(index).click();
  await sheet.waitFor({ state: "hidden" });
}
