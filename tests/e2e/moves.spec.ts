import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, createMember, hasDataApi, makeMatch, makeStaff } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const M = app.settings.move;
const S = app.moderation.moves;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

test("a member asks to move to Port Harcourt, staff approve, and the match comes along", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "one size is enough for the real flow (the previews cover phones)");
  const tag = Math.random().toString(36).slice(2, 6);
  const email = newEmail("move");
  const page = await (await browser.newContext()).newPage();
  await signIn(page, email);
  const me = await activateProfile(email, {
    firstName: `Tolu${tag}`,
    gender: "woman",
    interestedIn: ["men"],
    area: "Yaba",
  });
  const match = await createMember({
    firstName: `Kunle${tag}`,
    gender: "man",
    interestedIn: ["women"],
    area: "Ikeja",
  });
  await makeMatch(me, match);

  await page.goto(`${APP}/settings`);
  const card = page.getByRole("region", { name: M.title });
  await card.getByRole("button", { name: M.ask }).click();
  await card.getByText("Port Harcourt", { exact: true }).click();
  await card.getByLabel(M.areaLabel).selectOption({ label: "GRA" });
  await card.getByRole("button", { name: M.send }).click();
  await expect(card.getByRole("status")).toHaveText(
    M.pending.replace("{area}", "GRA").replace("{city}", "Port Harcourt"),
  );

  const staffEmail = newEmail("movestaff");
  const staff = await (await browser.newContext()).newPage();
  await signIn(staff, staffEmail);
  await makeStaff(staffEmail, "moderator");
  await staff.goto(`${APP}/moderation/moves`);
  await staff
    .getByTestId("move")
    .filter({ hasText: `Tolu${tag}` })
    .getByRole("button", { name: S.approve })
    .click();
  await expect(staff.getByRole("status")).toHaveText(S.done);

  await page.goto(`${APP}/settings`);
  await expect(
    page
      .getByRole("region", { name: M.title })
      .getByText(M.current.replace("{area}", "GRA").replace("{city}", "Port Harcourt")),
  ).toBeVisible();
  // Port Harcourt hasn't opened: Discover waits, but the match is still in Chats.
  await page.goto(`${APP}/discover`);
  await expect(page.getByTestId("city-waiting")).toBeVisible();
  await page.goto(`${APP}/chats`);
  await expect(page.getByText(`Kunle${tag}`)).toBeVisible();
});
