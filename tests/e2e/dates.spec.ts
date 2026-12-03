import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi, makeMatch, makeSpot } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const T = app.dates;
const S = app.safety;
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
  return { page, id, name };
}

test("two members plan a date; the one who blocks keeps their card", async ({
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "one size is enough for the two-person flow (the previews cover phones)");
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Dee${tag}`);
  const b = await member(browser, `Ebo${tag}`);
  const match = await makeMatch(a.id, b.id);
  const spot = `Date Spot ${tag}`;
  await makeSpot(spot, "Ibeju-Lekki");

  // A proposes from the chat.
  await a.page.goto(`${APP}/chats/${match}`);
  const sheet = a.page.getByRole("dialog", { name: T.sheetTitle.replace("{name}", b.name) });
  await expect(async () => {
    await a.page.getByRole("button", { name: T.planButton }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await sheet.getByLabel(T.searchLabel).fill(spot);
  await sheet.getByRole("button", { name: T.choose.replace("{spot}", spot) }).click();
  await sheet.getByRole("tab", { name: T.tabs.times }).click();
  await sheet.getByTestId("day").nth(1).click();
  await sheet.getByLabel(T.startLabel).selectOption({ index: 10 });
  await sheet.getByRole("button", { name: T.addTime }).click();
  await sheet.getByRole("button", { name: T.send.replace("{name}", b.name) }).click();
  await expect(a.page.getByTestId("date-card")).toContainText(
    T.card.waiting.replace("{name}", b.name),
  );

  // B picks the time: the date is set for both.
  await b.page.goto(`${APP}/chats/${match}`);
  const card = b.page.getByTestId("date-card");
  await expect(card).toContainText(spot);
  await card.getByRole("button", { name: /(am|pm)$/ }).click();
  await expect(card).toContainText(T.card.set);
  await expect(card.getByRole("link", { name: new RegExp(T.card.tellFriend) })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\//,
  );
  await a.page.reload();
  await expect(a.page.getByTestId("date-card")).toContainText(T.card.set);

  // B blocks A: B keeps the (read-only) card on the Chats tab; A's chat and date are gone.
  await b.page.getByRole("button", { name: S.menu }).click();
  const safety = b.page.getByRole("dialog");
  await safety.getByRole("button", { name: S.block.replace("{name}", a.name) }).click();
  await safety.getByRole("button", { name: S.blockYes }).click();
  await expect(safety.getByRole("status")).toHaveText(S.blocked.replace("{name}", a.name));
  await b.page.goto(`${APP}/chats`);
  const kept = b.page.getByTestId("date-card");
  await expect(kept).toContainText(spot);
  await expect(kept).toContainText(T.card.readOnly);
  await expect(kept.getByRole("button", { name: T.card.cancel })).toHaveCount(0);
  await a.page.goto(`${APP}/chats/${match}`);
  await expect(a.page.getByTestId("chat-not-found")).toBeVisible();
  await expect(a.page.getByTestId("date-card")).toHaveCount(0);
});
