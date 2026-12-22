import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi } from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const D = app.discover.deck;
const M = app.discover.match;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

// Men interested in men: only this file makes those, so other tests' members stay out.
async function person(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(name.toLowerCase());
  await signIn(page, email);
  const id = await activateProfile(email, {
    firstName: name,
    gender: "man",
    interestedIn: ["men"],
    area: "Ikeja",
  });
  return { page, id, name };
}
const topName = async (page: import("@playwright/test").Page) =>
  (await page.locator("[data-testid=deck-card][data-top] h2").innerText()).split(",")[0]!;
async function likeInDeck(page: import("@playwright/test").Page, name: string) {
  await page.goto(`${APP}/discover`);
  for (let i = 0; i < 40; i++) {
    const top = await topName(page);
    if (top === name) break;
    await page.getByRole("button", { name: D.passName.replace("{name}", top) }).click();
    await expect.poll(() => topName(page)).not.toBe(top); // wait for the pass to be saved
  }
  await page.getByRole("button", { name: D.likeName.replace("{name}", name), exact: true }).click();
}

test("a like back is a match: the second liker sees it now; the first gets a quiet strip, gone once the chat is opened", async ({
  browser,
}, testInfo) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const a = await person(browser, `Ade${tag}`);
  const b = await person(browser, `Bola${tag}`);
  await likeInDeck(a.page, b.name); // A first: no match yet
  await expect(a.page.getByTestId("match-moment")).toBeHidden();

  await likeInDeck(b.page, a.name); // B likes back: it's a match
  const moment = b.page.getByRole("dialog", { name: M.title });
  await expect(moment).toBeVisible();
  await expect(moment).toContainText(M.body.replace("{name}", a.name));
  await b.page.screenshot({ path: `screenshots/match-moment-${testInfo.project.name}.png` });
  await moment.getByRole("button", { name: M.keepSwiping }).click();
  await expect(moment).toBeHidden();

  // A wasn't swiping when it happened: no takeover, just a quiet strip on Discover (once)
  // and a dot on Chats. Opening the chat counts as seeing it.
  await a.page.goto(`${APP}/discover`);
  const strip = a.page.getByRole("region", { name: app.discover.newMatches.title });
  await expect(strip).toContainText(app.discover.newMatches.one.replace("{name}", b.name));
  await expect(a.page.getByRole("dialog", { name: M.title })).toBeHidden();
  await expect(a.page.getByTestId("chats-dot").first()).toBeAttached();
  await strip
    .getByRole("link", { name: app.discover.newMatches.sayHi.replace("{name}", b.name) })
    .click();
  await expect(a.page).toHaveURL(/\/chats\/[0-9a-f-]+\?start=1/);
  await a.page.goto(`${APP}/discover`);
  await expect(
    a.page.getByTestId("deck-card").or(a.page.getByTestId("deck-empty")).first(),
  ).toBeVisible();
  await expect(a.page.getByRole("region", { name: app.discover.newMatches.title })).toBeHidden();

  // Both see each other in Likes (your matches).
  for (const [me, them] of [
    [a, b],
    [b, a],
  ] as const) {
    await me.page.goto(`${APP}/likes`);
    await expect(me.page.getByRole("heading", { level: 1 })).toHaveText(app.likes.title);
    await expect(
      me.page.getByRole("link", { name: app.likes.open.replace("{name}", them.name) }),
    ).toBeVisible();
  }
  await a.page.getByRole("link", { name: app.likes.open.replace("{name}", b.name) }).click();
  await expect(a.page).toHaveURL(`${APP}/people/${b.id}`);
});
