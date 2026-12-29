import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi, makeOrganiser, makeStaff, pushLogFor } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { sceneryJpeg } from "./support/scenery";
import { APP, signIn } from "./support/sign-in";
import { publishEvent } from "./support/studio";

const S = app.studio;
const M = app.moderation.media;
const G = app.moderation.organisers;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async ({ isMobile }) => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
  test.skip(isMobile, "one size is enough for the real-storage flow (the previews cover phones)");
});

test("an applicant is told they're approved, by push and in Studio", async ({ browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const who = await (await browser.newContext()).newPage();
  const email = newEmail("applicant");
  await signIn(who, email);
  await who.goto(`${APP}/studio`);
  await who.getByLabel(app.organise.fields.name).fill(`Tobi ${tag}`);
  await who.getByLabel(app.organise.fields.organisation).fill(`Vibes ${tag}`);
  await who.getByLabel(app.organise.fields.phone).fill("08031234567");
  await who
    .getByLabel(app.organise.fields.link, { exact: false })
    .fill("https://example.com/vibes");
  await who.getByRole("button", { name: app.organise.apply }).click();
  await expect(who.getByText(app.organise.pending)).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  const adminEmail = newEmail("admin");
  await signIn(admin, adminEmail);
  await makeStaff(adminEmail, "admin");
  await admin.goto(`${APP}/moderation/organisers`);
  await admin
    .getByTestId("organiser")
    .filter({ hasText: `Vibes ${tag}` })
    .getByRole("button", { name: G.approve })
    .click();

  await who.goto(`${APP}/studio`);
  const notice = who.getByRole("status", { name: S.notice.approvedTitle });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: S.notice.gotIt }).click();
  await who.reload();
  await expect(who.getByRole("status", { name: S.notice.approvedTitle })).toHaveCount(0);
});

test("a poster waits for staff, then shows on What's on; the organiser is told", async ({
  browser,
}) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Poster Night ${tag}`;
  const org = await (await browser.newContext()).newPage();
  const orgEmail = newEmail("organiser");
  await signIn(org, orgEmail);
  const orgId = await makeOrganiser(orgEmail);
  await org.goto(`${APP}/studio`);
  await publishEvent(org, { name, poster: await sceneryJpeg(1200, 1500) });
  const row = org.getByTestId("org-event").filter({ hasText: name });
  await expect(row).toContainText(S.chips.waiting.replace("{kind}", S.chips.poster));

  const fan = await (await browser.newContext()).newPage();
  const fanEmail = newEmail("fan");
  await signIn(fan, fanEmail);
  await activateProfile(fanEmail, { firstName: "Fan", area: "Ikoyi" });
  await fan.goto(`${APP}/events`);
  const card = fan.getByTestId("event").filter({ hasText: name });
  await expect(card).toBeVisible();
  await expect(card.getByRole("img", { name: S.form.poster })).toHaveCount(0);

  const mod = await (await browser.newContext()).newPage();
  const modEmail = newEmail("moderator");
  await signIn(mod, modEmail);
  await makeStaff(modEmail);
  await mod.goto(`${APP}/moderation/media`);
  const item = mod.getByTestId("media-item").filter({ hasText: name });
  await expect(item.getByRole("img")).toBeVisible();
  await item.getByRole("button", { name: M.approve }).click();
  await expect(mod.getByRole("status")).toHaveText(M.approved);

  await fan.reload();
  await expect(
    fan.getByTestId("event").filter({ hasText: name }).getByRole("img", { name: S.form.poster }),
  ).toBeVisible();
  await org.reload();
  await expect(org.getByTestId("org-event").filter({ hasText: name })).toContainText(
    S.chips.approved.replace("{kind}", S.chips.poster),
  );
  expect((await pushLogFor(String(orgId))).map((p) => p.kind)).toContain("event_media");
});
