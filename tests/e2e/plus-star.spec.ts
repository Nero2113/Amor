import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, givePlus, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("a little star beside the Amor logo, only for Plus members", async ({ page, isMobile }) => {
  const email = newEmail("star");
  await signIn(page, email);
  const id = await activateProfile(email, { firstName: "Star", area: "Ikoyi" });
  const logoArea = isMobile
    ? page.getByRole("banner")
    : page.getByRole("navigation", { name: "Main" }).last();
  await page.goto(`${APP}/discover`);
  await expect(logoArea.getByText("amor", { exact: true }).first()).toBeVisible();
  await expect(logoArea.getByRole("img", { name: app.nav.plusStar })).toHaveCount(0);
  await givePlus(id);
  await page.reload();
  // The pin's heart turns gold with two little sparkles (owner, 2026-12-23), not a plain star.
  const pin = logoArea.getByRole("img", { name: app.nav.plusStar });
  await expect(pin).toBeVisible();
  await expect(pin).toHaveAttribute("data-plus", "true");
  await expect(logoArea.getByText("★")).toHaveCount(0);
});
