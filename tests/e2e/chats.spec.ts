import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi, makeMatch } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const C = app.chats;
test.use({ storageState: { cookies: [], origins: [] } });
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
