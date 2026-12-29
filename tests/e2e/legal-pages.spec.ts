import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import site from "../../src/content/site.json";

const SITE = "http://localhost:3000";
const B = site.business;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);
const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test.use({ storageState: { cookies: [], origins: [] } });

for (const path of ["/privacy", "/terms", "/refunds", "/cookies"]) {
  test(`${path} loads, names who runs Amor and how to reach us, and is reachable from the footer`, async ({
    page,
  }) => {
    await page.goto(`${SITE}${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const who = page.getByTestId("business-details");
    await expect(who).toContainText(B.name);
    await expect(who).toContainText(B.address);
    await expect(
      page.locator("footer").getByRole("link", {
        name: new RegExp(`^${site.footer.find((l) => l.path === path)!.label}$`),
      }),
    ).toHaveAttribute("href", path);
    expect(await serious(page)).toEqual([]);
    await noSideways(page);
  });
}

test("the privacy policy matches what the app does", async ({ page }) => {
  await page.goto(`${SITE}/privacy`);
  const body = page.locator("main");
  for (const fact of [
    "email address",
    "Paystack",
    "Brevo",
    "push",
    "copy of the last 30 messages",
    "Download my data",
  ])
    await expect(body).toContainText(fact);
  await expect(body).not.toContainText("phone number;");
  // Plan a Date has no map any more, so no map-tile service sees anyone's IP address.
  await expect(body).not.toContainText("OpenFreeMap");
});

test("terms and the refund policy describe the refunds Amor actually gives", async ({ page }) => {
  await page.goto(`${SITE}/refunds`);
  await expect(page.locator("main")).toContainText("48 hours");
  await expect(page.locator("main")).toContainText("Amor cancels");
  await page.goto(`${SITE}/terms`);
  await expect(page.locator("main")).not.toContainText("passport");
  await expect(page.locator("main")).not.toContainText("Mixer tickets are not refundable");
});

test("the cookie policy lists every cookie, including the sign-up link tag, and no third-party trackers", async ({
  page,
}) => {
  await page.goto(`${SITE}/cookies`);
  const main = page.locator("main");
  await expect(main).toContainText("amor_signin");
  await expect(main).toContainText("amor_src");
  await expect(main).toContainText("90 days");
  await expect(main).toContainText("no advertising cookies");
  await expect(main).toContainText("no third-party trackers");
  await page.goto(`${SITE}/privacy`);
  await expect(page.locator("main")).toContainText("amor_src");
});

test("signing up says what you agree to, with links to the terms and privacy policy", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/sign-in");
  await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute("href", `${SITE}/terms`);
  await expect(page.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
    "href",
    `${SITE}/privacy`,
  );
});

test("every picture on the homepage says what it shows", async ({ page }) => {
  await page.goto(`${SITE}/`);
  const missing = await page.locator("img:not([alt]), img[alt='']").count();
  expect(missing).toBe(0);
});

test("onboarding's consent step links to the terms and privacy policy, opening in a new tab (preview)", async ({
  page,
}) => {
  await page.goto("http://app.localhost:3000/design/consent");
  const terms = page.getByRole("link", { name: /Read the Terms of use/ });
  const privacy = page.getByRole("link", { name: /Read the Privacy policy/ });
  await expect(terms).toHaveAttribute("href", `${SITE}/terms`);
  await expect(privacy).toHaveAttribute("href", `${SITE}/privacy`);
  await expect(terms).toHaveAttribute("target", "_blank");
});

test("the privacy policy covers NDPA essentials, with bold key phrases and no stray markers", async ({
  page,
}) => {
  await page.goto(`${SITE}/privacy`);
  const main = page.getByRole("main");
  for (const t of [
    "Sensitive data, and your explicit consent",
    "Why we use your data, and the legal basis",
    "Automated matching",
    "How we protect it",
    "Where your data is stored",
  ])
    await expect(main.getByRole("heading", { name: t })).toBeVisible();
  await expect(main).toContainText("amor.nigeria@gmail.com");
  await expect(main.locator("strong").first()).toBeVisible();
  expect(await main.innerText()).not.toContain("**");
});

test("organisers are told what happens to their bank details and ticket money", async ({
  page,
}) => {
  await page.goto(`${SITE}/privacy`);
  await expect(page.locator("main")).toContainText("last 4 digits of the account number");
  await page.goto(`${SITE}/terms`);
  const main = page.locator("main");
  await expect(
    main.getByRole("heading", { name: "If you sell tickets to your events" }),
  ).toBeVisible();
  // Amor holds the money until after the event (since 28 December 2026), then pays the organiser.
  await expect(main).toContainText(
    "Amor holds the ticket money until 24 hours after your event, then pays you your share",
  );
  await expect(main).toContainText("minus Amor's 10%");
  await expect(main).toContainText("by bank transfer");
  await expect(main).not.toContainText("Amor doesn't hold your money");
  await expect(main).toContainText("48 hours");
  await expect(main).toContainText("Refunds go back to whoever paid");
  await page.goto(`${SITE}/privacy`);
  await expect(page.locator("main")).toContainText(
    "Amor holds ticket money until 24 hours after each event",
  );
});

test("the privacy policy says truthfully what door scans keep and how changes are told", async ({
  page,
}) => {
  await page.goto(`${SITE}/privacy`);
  const main = page.locator("main");
  // door_tries keeps only who scanned and when (for the 10-an-hour pause), never the code typed.
  await expect(main).not.toContainText("any wrong codes you type");
  await expect(main).toContainText("not the code itself");
  await expect(main).not.toContainText("before it takes effect");
  await expect(main).toContainText(
    "we'll tell you in the app when it changes, and the date at the top shows when",
  );
  await page.goto(`${SITE}/terms`);
  await expect(page.locator("main")).not.toContainText("before they take effect");
});

test("the privacy policy covers Pay for me payers, door teams, ticket scans and follows, dated 28 December", async ({
  page,
}) => {
  await page.goto(`${SITE}/privacy`);
  const main = page.locator("main");
  await expect(main.getByRole("heading", { name: "Pay for me" })).toBeVisible();
  for (const fact of [
    "you don't need an Amor account",
    "Amor keeps only a scrambled form of it (a hash)",
    "Anyone who has the link",
    "door team",
    "the organiser sees your email address and role",
    "when your ticket is scanned at the door",
    "organisers you follow",
    "Effective 28 December 2026.",
    "Effective date: 28 December 2026.",
  ])
    await expect(main).toContainText(fact);
  await expect(main).not.toContainText("22 December 2026");
});

test("the terms say Pay for me tickets are the member's and refunds go back to whoever paid", async ({
  page,
}) => {
  await page.goto(`${SITE}/terms`);
  const main = page.locator("main");
  await expect(main.getByRole("heading", { name: "Pay for me" })).toBeVisible();
  await expect(main).toContainText(
    "can't be transferred to someone else, resold or exchanged for money",
  );
  await expect(main).toContainText("Refunds go back to whoever paid");
  await expect(main).not.toContainText("both your share and Amor's");
  await expect(main).toContainText("Effective 28 December 2026.");
});
