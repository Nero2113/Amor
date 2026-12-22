import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { APP } from "./support/sign-in";

const C = app.chats;
const PR = app.chats.prompts;
const P = app.onboarding.steps.prompts;

test("reply to one of their prompts from the chat: it's quoted on your message (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/chats/sample-chat`);
  const sheet = page.getByRole("dialog", { name: PR.title.replace("{name}", "Tolu") });
  await expect(async () => {
    await page.getByRole("button", { name: PR.open.replace("{name}", "Tolu") }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(sheet).toContainText("My toxic trait is…");
  await sheet
    .getByRole("button", { name: PR.reply.replace("{question}", "My toxic trait is…") })
    .click();
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId("replying")).toContainText("My toxic trait is…");
  await page.getByLabel(C.messageLabel.replace("{name}", "Tolu")).fill("25 minutes is crazy 😂");
  await page.getByRole("button", { name: C.send, exact: true }).click();
  const sent = page
    .getByRole("log")
    .getByRole("listitem")
    .filter({ hasText: "25 minutes is crazy" });
  const quote = sent.getByTestId("prompt-quote");
  await expect(quote).toContainText(PR.theirs.replace("{name}", "Tolu"));
  await expect(quote).toContainText("My toxic trait is…");
  await expect(quote).toContainText("I'll say 5 minutes and mean 25.");
  await page.screenshot({ path: `screenshots/prompt-reply-${testInfo.project.name}.png` });
});

test("the prompts step explains what prompts are for (preview)", async ({ page }) => {
  await page.goto(`${APP}/design/prompts`);
  const why = page.getByRole("region", { name: P.why.title });
  await expect(why).toBeVisible();
  for (const line of P.why.points) await expect(why).toContainText(line);
});
