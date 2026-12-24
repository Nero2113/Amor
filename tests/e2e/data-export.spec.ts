import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const D = app.settings.data;

test("Settings offers 'Download my data' (preview)", async ({ page }) => {
  await page.goto(`${APP}/settings/sample`);
  const card = page.getByRole("region", { name: D.title });
  await expect(card.getByRole("link", { name: D.download })).toHaveAttribute(
    "href",
    "/api/me/export",
  );
});

test.describe("on real Supabase", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test.beforeEach(async () => {
    test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
  });

  test("a member downloads their own data as a file; signed-out visitors can't", async ({
    page,
    request,
  }) => {
    const email = newEmail("export");
    await signIn(page, email);
    await activateProfile(email, { firstName: "Kemi", area: "Yaba" });
    const res = await page.request.get(`${APP}/api/me/export`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-disposition"]).toMatch(
      /attachment; filename="amor-my-data-\d{4}-\d{2}-\d{2}\.json"/,
    );
    const data = await res.json();
    expect(data.profile.first_name).toBe("Kemi");
    expect(data.account.email).toBe(email);
    expect((await request.get(`${APP}/api/me/export`)).status()).toBe(401);
  });
});
