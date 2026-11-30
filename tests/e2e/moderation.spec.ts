import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, banEmail, hasDataApi, makeMatch, makeStaff } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const M = app.moderation;
const S = app.safety;
const ST = app.standing;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

async function member(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(name.toLowerCase());
  await signIn(page, email);
  const id = await activateProfile(email, {
    firstName: name,
    gender: "man",
    interestedIn: ["men"],
    area: "Ibeju-Lekki",
  });
  return { page, id, name, email };
}
async function staff(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(name.toLowerCase());
  await signIn(page, email);
  await makeStaff(email);
  return { page, name };
}

test("a danger report reaches staff first; a ban sticks; a different moderator decides the appeal", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Rep${tag}`);
  const b = await member(browser, `Bad${tag}`);
  const match = await makeMatch(a.id, b.id);

  // A reports B from their chat (danger is urgent).
  await a.page.goto(`${APP}/chats/${match}`);
  await a.page.getByRole("button", { name: S.menu }).click();
  const sheet = a.page.getByRole("dialog");
  await sheet.getByRole("button", { name: S.reportTitle.replace("{name}", b.name) }).click();
  await sheet.getByRole("radio", { name: S.reasons.danger }).check();
  await sheet.getByRole("button", { name: S.send }).click();
  await expect(sheet.getByRole("status")).toContainText(S.sentUrgent);

  // Staff S sees it (urgent first) and bans B.
  const s = await staff(browser, `Sam${tag}`);
  await s.page.goto(`${APP}/moderation`);
  const row = s.page.getByRole("list", { name: M.queue }).getByRole("link").first();
  await expect(row).toContainText(b.name);
  await expect(row).toContainText(M.urgent);
  await row.click();
  await s.page.getByRole("radio", { name: M.actions.ban }).check();
  await s.page.getByLabel(M.whyLabel).fill("Threats in chat");
  await s.page.getByRole("button", { name: M.submit }).click();
  await expect(s.page.getByRole("status")).toHaveText(M.done);

  // B is sent to the ban screen and can appeal once.
  await b.page.goto(`${APP}/discover`);
  await expect(b.page).toHaveURL(`${APP}/banned`);
  await b.page
    .getByLabel(ST.appealLabel)
    .fill("That was a song lyric, not a threat. Please look again.");
  await b.page.getByRole("button", { name: ST.appealSend }).click();
  await expect(b.page.getByRole("status")).toHaveText(ST.appealSent);
  await b.page.reload();
  await expect(b.page.getByLabel(ST.appealLabel)).toHaveCount(0);

  // S can't decide their own ban's appeal; T lifts it.
  await s.page.goto(`${APP}/moderation/appeals`);
  const mine = s.page.getByRole("listitem").filter({ hasText: b.name });
  await expect(mine).toContainText(M.yourBan);
  const t = await staff(browser, `Tara${tag}`);
  await t.page.goto(`${APP}/moderation/appeals`);
  const appeal = t.page.getByRole("listitem").filter({ hasText: b.name });
  await appeal.getByLabel(M.whyLabel).fill("Lyric, not a threat");
  await appeal.getByRole("button", { name: M.lift }).click();
  await expect(appeal.getByRole("status")).toHaveText(M.decided);
  await b.page.goto(`${APP}/discover`);
  await expect(b.page).toHaveURL(`${APP}/discover`);
});

test("members can't open moderation; a banned email can't sign up again", async ({
  browser,
  page,
}) => {
  const m = await member(browser, `Mem${Math.random().toString(36).slice(2, 6)}`);
  await m.page.goto(`${APP}/moderation`);
  await expect(m.page.getByText(M.empty)).toHaveCount(0);
  await expect(m.page.getByRole("list", { name: M.queue })).toHaveCount(0);

  const email = newEmail("banned");
  await banEmail(email);
  await page.goto(`${APP}/sign-in`);
  await page.getByLabel(app.signIn.emailLabel).fill(email);
  await page.getByRole("button", { name: app.signIn.submit }).click();
  await expect(page.getByText(app.signIn.errors.refused)).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in$/);
});
