import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  closeCity,
  createMember,
  hasDataApi,
  makeStaff,
  pushLogFor,
} from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const W = app.cities.waiting;
const C = app.moderation.cities;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("Abuja: members wait, an admin opens the city, everyone waiting gets one push and sees Discover", async ({
  browser,
  isMobile,
  request,
}) => {
  test.skip(isMobile, "opens a real city: run once (the previews cover phones)");
  await closeCity("abuja");
  try {
    const tag = Math.random().toString(36).slice(2, 6);
    const email = newEmail("abuja");
    const page = await (await browser.newContext()).newPage();
    await signIn(page, email);
    const me = await activateProfile(email, {
      firstName: `Amina${tag}`,
      gender: "woman",
      interestedIn: ["men"],
      city: "abuja",
      area: "Wuse",
    });
    await createMember({
      firstName: `Bala${tag}`,
      gender: "man",
      interestedIn: ["women"],
      city: "abuja",
      area: "Jabi",
    });

    // While Abuja is closed: the waiting card, nobody to swipe.
    await page.goto(`${APP}/discover`);
    await expect(
      page.getByRole("heading", { name: W.title.replace("{city}", "Abuja") }),
    ).toBeVisible();
    await expect(page.getByTestId("deck-card")).toHaveCount(0);

    // An admin opens Abuja.
    const staffEmail = newEmail("cityadmin");
    const staff = await (await browser.newContext()).newPage();
    await signIn(staff, staffEmail);
    await makeStaff(staffEmail, "admin");
    await staff.goto(`${APP}/moderation/cities`);
    await staff.getByRole("button", { name: C.openButton.replace("{city}", "Abuja") }).click();
    await staff.getByRole("button", { name: C.confirm.replace("{city}", "Abuja") }).click();
    await expect(staff.getByRole("status")).toHaveText(C.opened.replace("{city}", "Abuja"));

    // The job sends the opening push once, however often it runs.
    for (let i = 0; i < 2; i++) {
      const r = await request.post(`${APP}/api/jobs/cities`, {
        headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
      });
      expect(r.ok()).toBe(true);
    }
    expect((await pushLogFor(me)).filter((p) => p.kind === "city_open")).toHaveLength(1);

    // Discover now shows people in Abuja.
    await page.goto(`${APP}/discover`);
    await expect(page.getByTestId("deck-card").filter({ hasText: `Bala${tag}` })).toBeVisible();
  } finally {
    await closeCity("abuja");
  }
});
