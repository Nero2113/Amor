import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  eventByName,
  hasDataApi,
  makeMatch,
  makeOrganiser,
  setEventTimes,
} from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const E = app.events;
const O = app.organise;
const HOUR = 60 * 60 * 1000;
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
    gender: "woman",
    interestedIn: ["women"],
    area: "Ikoyi",
  });
  return { page, id, name };
}

async function checkIn(page: import("@playwright/test").Page, code: string) {
  await page.goto(`${APP}/check-in?code=${code}`);
  await page.getByRole("button", { name: E.submit }).click();
  // Success is a status; a refused code is an alert.
  return page.getByRole("status").or(page.getByRole("alert")).first();
}

test("an event's check-ins: two members both there see it on each other's profiles", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "one size is enough for the three-person flow (the previews cover phones)");
  const tag = Math.random().toString(36).slice(2, 6);

  // An approved organiser makes an event starting in 30 minutes (codes work from an hour before).
  const org = await (await browser.newContext()).newPage();
  const orgEmail = newEmail("organiser");
  await signIn(org, orgEmail);
  // Also a member, so the "own event" rule is what stops their check-in.
  await activateProfile(orgEmail, { firstName: `Org${tag}`, area: "Ikoyi" });
  await makeOrganiser(orgEmail);
  const name = `Rooftop Mixer ${tag}`;
  await org.goto(`${APP}/organise`);
  await org.getByRole("button", { name: O.newEvent }).click();
  const form = org.getByRole("dialog");
  await form.getByLabel(O.form.name).fill(name);
  await form.getByLabel(O.form.venue).fill("Test Venue");
  await form.getByLabel(O.form.link).fill("https://example.com/mixer");
  await form.getByRole("button", { name: O.form.save }).click();
  const row = org.getByTestId("org-event").filter({ hasText: name });
  await expect(row).toContainText(O.checkinsLater);
  const event = await eventByName(name);
  const start = Date.now() + HOUR / 2;
  await setEventTimes(event.id, new Date(start), new Date(start + 3 * HOUR));

  // The organiser can't check in to their own event.
  await expect(await checkIn(org, event.code)).toHaveText(E.own);

  // Two members check in with the code; a wrong code gets a plain message.
  const a = await member(browser, `Ada${tag}`);
  const b = await member(browser, `Bola${tag}`);
  await expect(await checkIn(a.page, "ZZZZZZ")).toHaveText(E.wrong);
  await expect(await checkIn(a.page, event.code)).toHaveText(E.ok.replace("{event}", name));
  await expect(await checkIn(b.page, event.code.toLowerCase())).toHaveText(
    E.ok.replace("{event}", name),
  );
  await makeMatch(a.id, b.id);

  // While it's on: no sticker yet, and the organiser still sees no count.
  await a.page.goto(`${APP}/people/${b.id}`);
  await expect(a.page.getByRole("heading", { name: b.name })).toBeVisible();
  await expect(a.page.getByTestId("both-at")).toHaveCount(0);

  // After it ends: each sees "You were both at…" on the other; the organiser sees the number.
  await setEventTimes(event.id, new Date(Date.now() - 4 * HOUR), new Date(Date.now() - HOUR));
  await a.page.reload();
  await expect(a.page.getByTestId("both-at")).toHaveText(E.bothAt.replace("{event}", name));
  await b.page.goto(`${APP}/people/${a.id}`);
  await expect(b.page.getByTestId("both-at")).toHaveText(E.bothAt.replace("{event}", name));
  await org.goto(`${APP}/organise`);
  await expect(org.getByTestId("org-event").filter({ hasText: name })).toContainText(
    O.checkins.replace("{n}", "2"),
  );
});
