import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi, makeMatch, pushLogFor } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const C = app.chats;
test.use({
  storageState: { cookies: [], origins: [] },
  // Chromium's fake microphone (a test tone), so voice notes can really be recorded.
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  permissions: ["microphone"],
});
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

async function member(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(name.toLowerCase());
  await signIn(page, email);
  // Far from the deck tests' members, so they stay out of other tests' decks.
  const id = await activateProfile(email, {
    firstName: name,
    gender: "man",
    interestedIn: ["men"],
    area: "Ibeju-Lekki",
  });
  return { page, id, name };
}

test("two matches chat live; nobody else can open their chat", async ({ browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Ade${tag}`);
  const b = await member(browser, `Bola${tag}`);
  const match = await makeMatch(a.id, b.id);

  // A new match shows the countdown in the list.
  await a.page.goto(`${APP}/chats`);
  const row = a.page
    .getByRole("list", { name: C.title })
    .getByRole("link", { name: new RegExp(b.name) });
  await expect(row).toContainText(/left/);
  await expect(row).toContainText(C.sayHi);

  // Both open the chat; A writes, B sees it without reloading.
  await b.page.goto(`${APP}/chats/${match}`);
  await row.click();
  await expect(a.page).toHaveURL(`${APP}/chats/${match}`);
  await a.page.getByLabel(C.messageLabel.replace("{name}", b.name)).fill("Hi from A");
  await a.page.getByRole("button", { name: C.send }).click();
  await expect(a.page.getByRole("log").getByText("Hi from A")).toBeVisible();
  await expect(b.page.getByRole("log"), "B's live connection").toHaveAttribute(
    "data-live",
    "SUBSCRIBED",
    { timeout: 10000 },
  );
  await expect(b.page.getByRole("log").getByText("Hi from A")).toBeVisible({ timeout: 7000 });

  // B replies with a money request: A sees it live, with a safety tip.
  await b.page.getByLabel(C.messageLabel.replace("{name}", a.name)).fill("Abeg send me 20k");
  await b.page.keyboard.press("Enter");
  await expect(a.page.getByRole("log").getByText("Abeg send me 20k")).toBeVisible({
    timeout: 7000,
  });
  await expect(a.page.getByRole("log").getByText(app.safety.moneyTip)).toBeVisible();
  await expect(b.page.getByRole("log").getByText(app.safety.moneyTip)).toHaveCount(0); // not for the sender

  // The countdown is gone once someone has written.
  await a.page.goto(`${APP}/chats`);
  await expect(row).toContainText("Abeg send me 20k");
  await expect(row).not.toContainText(C.sayHi);

  // A third member can't open it.
  const c = await member(browser, `Chi${tag}`);
  await c.page.goto(`${APP}/chats/${match}`);
  await expect(c.page.getByTestId("chat-not-found")).toBeVisible();
  await expect(c.page.getByText("Hi from A")).toHaveCount(0);
});

test("a match nobody wrote to for 72 hours is gone", async ({ browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Old${tag}`);
  const b = await member(browser, `Late${tag}`);
  const match = await makeMatch(a.id, b.id, 73);
  await a.page.goto(`${APP}/chats`);
  await expect(a.page.getByRole("link", { name: new RegExp(b.name) })).toHaveCount(0);
  await a.page.goto(`${APP}/chats/${match}`);
  await expect(a.page.getByTestId("chat-not-found")).toBeVisible();
});

test("a voice note is recorded, sent and played", async ({ browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Voc${tag}`);
  const b = await member(browser, `Ear${tag}`);
  const match = await makeMatch(a.id, b.id);
  await b.page.goto(`${APP}/chats/${match}`);
  await a.page.goto(`${APP}/chats/${match}`);
  await a.page.getByRole("button", { name: C.record }).click();
  await expect(a.page.getByRole("status").filter({ hasText: /Recording/ })).toBeVisible();
  await a.page.waitForTimeout(2200);
  await a.page.getByRole("button", { name: C.stopRecording }).click();
  await a.page.getByRole("button", { name: /Send voice note \(0:0\d\)/ }).click();
  await expect(a.page.getByRole("log").getByTestId("voice-note")).toBeVisible();
  // B gets it live and can play it.
  const note = b.page.getByRole("log").getByTestId("voice-note");
  await expect(note).toBeVisible({ timeout: 7000 });
  await expect(note).toContainText(/0:0\d/);
  await expect
    .poll(
      () =>
        note.getByTestId("voice-note-audio").evaluate((el) => (el as HTMLAudioElement).duration),
      { timeout: 7000 },
    )
    .toBeGreaterThan(0);
  await note.getByRole("button", { name: /Play voice note/ }).click();
  await expect(note.getByRole("button", { name: C.pauseNote })).toBeVisible();
});

test("a message buzzes the other person, unless they have the chat open", async ({ browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Buz${tag}`);
  const b = await member(browser, `Zed${tag}`);
  const match = await makeMatch(a.id, b.id);
  await b.page.goto(`${APP}/chats`); // B is around, but not in this chat
  await a.page.goto(`${APP}/chats/${match}`);
  const box = a.page.getByLabel(C.messageLabel.replace("{name}", b.name));
  await box.fill("First!");
  await a.page.getByRole("button", { name: C.send }).click();
  await expect
    .poll(async () => (await pushLogFor(b.id)).filter((p) => p.kind === "message").length)
    .toBe(1);

  await b.page.goto(`${APP}/chats/${match}`); // now B is looking at it
  await expect(b.page.getByRole("log").getByText("First!")).toBeVisible();
  await b.page.waitForTimeout(1500);
  await box.fill("Second!");
  await a.page.getByRole("button", { name: C.send }).click();
  await expect(b.page.getByRole("log").getByText("Second!")).toBeVisible({ timeout: 7000 });
  expect((await pushLogFor(b.id)).filter((p) => p.kind === "message")).toHaveLength(1);
});

test("blocking from a chat makes both people vanish for each other; unblocking is in Settings", async ({
  browser,
}) => {
  const S = app.safety;
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await member(browser, `Blk${tag}`);
  const b = await member(browser, `Gon${tag}`);
  const match = await makeMatch(a.id, b.id);
  await a.page.goto(`${APP}/chats/${match}`);
  await a.page.getByRole("button", { name: S.menu }).click();
  const sheet = a.page.getByRole("dialog");
  await sheet.getByRole("button", { name: S.block.replace("{name}", b.name) }).click();
  await sheet.getByRole("button", { name: S.blockYes }).click();
  await expect(sheet.getByRole("status")).toHaveText(S.blocked.replace("{name}", b.name));
  await a.page.keyboard.press("Escape");
  await expect(a.page).toHaveURL(`${APP}/chats`);
  await expect(a.page.getByRole("link", { name: new RegExp(b.name) })).toHaveCount(0);
  // B no longer sees A anywhere.
  await b.page.goto(`${APP}/chats`);
  await expect(b.page.getByRole("link", { name: new RegExp(a.name) })).toHaveCount(0);
  await b.page.goto(`${APP}/people/${a.id}`);
  await expect(b.page.getByTestId("person-not-found")).toBeVisible();
  // A can unblock from Settings.
  await a.page.goto(`${APP}/settings`);
  await a.page.getByRole("button", { name: S.unblock.replace("{name}", b.name) }).click();
  await expect(a.page.getByText(S.noneBlocked)).toBeVisible();
});
