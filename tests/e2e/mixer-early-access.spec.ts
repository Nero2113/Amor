import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const E = app.mixers.early;

test("before the general sale, free members see when it opens and a way to Plus (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/mixers/sample?early=1`);
  const note = page.getByTestId("early-access");
  await expect(note).toContainText(E.waitTitle.replace(" {when}", ""));
  await expect(note.getByRole("link", { name: E.getPlus })).toHaveAttribute(
    "href",
    "/plus?from=mixers",
  );
  for (const b of await page.getByTestId("class").getByRole("button").all())
    await expect(b).toBeDisabled();
});

test("Plus members can buy during early access (preview)", async ({ page }) => {
  await page.goto(`${APP}/mixers/sample?early=1&plus=1`);
  await expect(page.getByTestId("early-access")).toContainText(E.plusTitle);
  await expect(page.getByTestId("class").first().getByRole("button").first()).toBeEnabled();
});
