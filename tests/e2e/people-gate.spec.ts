import { expect, test } from "@playwright/test";
import { activateProfile, createMember, hasDataApi, setRequireVerification } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

/**
 * The verification switch ON (as it must be at launch). This flips a setting for the whole
 * database, so it runs in its own "gate" project, after every other test, one at a time.
 */
test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ mode: "serial" });

test.describe("with the verification switch ON", () => {
  test.beforeAll(async () => {
    test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
    await setRequireVerification(true);
  });
  test.afterAll(async () => {
    if (await hasDataApi()) await setRequireVerification(false);
  });

  test("an unverified member's profile can't be opened, even by a verified member", async ({
    page,
  }) => {
    const email = newEmail("gate-v");
    await signIn(page, email);
    await activateProfile(email, { verified: true });
    const ada = await createMember({ firstName: "Ada" });
    const funke = await createMember({ firstName: "Funke", verified: true });

    await page.goto(`${APP}/people/${ada}`);
    await expect(page.getByTestId("person-not-found")).toBeVisible();
    await expect(page.getByText("Ada's answer 1.")).toHaveCount(0);

    // Verified people still see each other, with the stamp.
    await page.goto(`${APP}/people/${funke}`);
    await expect(page.getByTestId("verified-stamp")).toBeVisible();
  });

  test("an unverified member sees nobody, not even verified people", async ({ page }) => {
    const email = newEmail("gate-u");
    await signIn(page, email);
    await activateProfile(email);
    const funke = await createMember({ firstName: "Funke", verified: true });
    await page.goto(`${APP}/people/${funke}`);
    await expect(page.getByTestId("person-not-found")).toBeVisible();
  });
});
