import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";
import { hasDataApi } from "./support/admin";
import { codeFor, newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

// Every test here starts signed out.
test.use({ storageState: { cookies: [], origins: [] } });

const seriousA11y = async (page: import("@playwright/test").Page) => {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const r = await new AxeBuilder({ page }).analyze();
  return r.violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => `${v.id}: ${v.nodes.length}`);
};

test.describe("email-code sign-in", () => {
  test("a new person joins from the welcome screen with just an email and a code", async ({
    page,
  }) => {
    const email = newEmail("join");
    await page.goto(`${APP}/`);
    await page.getByRole("link", { name: app.welcome.start }).click();
    await expect(page).toHaveURL(`${APP}/sign-in`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(app.signIn.title);

    await page.getByLabel(app.signIn.emailLabel).fill(email);
    const since = Date.now();
    await page.getByRole("button", { name: app.signIn.submit }).click();

    await expect(page).toHaveURL(/\/sign-in\/code$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(app.code.title);
    await expect(page.getByText(email)).toBeVisible(); // "We sent a 6-digit code to …"
    expect(page.url(), "the email is never put in the address bar").not.toContain("example.test");

    await page.getByLabel(app.code.codeLabel).fill(await codeFor(email, since));
    await page.getByRole("button", { name: app.code.submit }).click();
    await expect(page).toHaveURL(/\/onboarding/); // brand-new members start onboarding
  });

  test("after 5 wrong codes Amor stops checking until a new code is sent (no guessing)", async ({
    page,
  }) => {
    test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
    const email = newEmail("guess");
    await page.goto(`${APP}/sign-in`);
    await page.getByLabel(app.signIn.emailLabel).fill(email);
    let since = Date.now();
    await page.getByRole("button", { name: app.signIn.submit }).click();
    const real = await codeFor(email, since);
    const wrong = real === "000000" ? "111111" : "000000";
    // Each try waits for the server's answer (the error text stays on screen between tries).
    const submit = async (code: string) => {
      await page.getByLabel(app.code.codeLabel).fill(code);
      await Promise.all([
        page.waitForResponse(
          (r) => r.request().method() === "POST" && r.url().includes("/sign-in/code"),
        ),
        page.getByRole("button", { name: app.code.submit }).click(),
      ]);
    };
    for (let i = 0; i < 5; i++) {
      await submit(wrong);
      await expect(page.getByText(app.code.errors.invalid)).toBeVisible();
    }
    // Even the right code is refused now.
    await submit(real);
    await expect(page.getByText(app.code.errors.tooMany)).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in\/code$/);
    // A new code starts again.
    since = Date.now();
    // Like a person: if told to wait, wait and tap again.
    await expect(async () => {
      since = Date.now();
      await page.getByRole("button", { name: app.code.resend }).click();
      await expect(page.getByText(app.code.resent)).toBeVisible({ timeout: 3000 });
    }).toPass({ intervals: [2000, 5000, 10000, 20000], timeout: 90_000 });
    await page.getByLabel(app.code.codeLabel).fill(await codeFor(email, since));
    await page.getByRole("button", { name: app.code.submit }).click();
    await expect(page).toHaveURL(/\/onboarding/);
  });

  test("after a wrong code, Send a new code always shows what happened (sent, or wait)", async ({
    page,
  }) => {
    const email = newEmail("newest");
    await page.goto(`${APP}/sign-in`);
    await page.getByLabel(app.signIn.emailLabel).fill(email);
    const since = Date.now();
    await page.getByRole("button", { name: app.signIn.submit }).click();
    const real = await codeFor(email, since);
    await page.getByLabel(app.code.codeLabel).fill(real === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: app.code.submit }).click();
    await expect(page.getByText(app.code.errors.invalid)).toBeVisible();
    await page.getByRole("button", { name: app.code.resend }).click();
    // The old "That code didn't work" gives way to the newest message.
    await expect(
      page.getByText(app.code.resent).or(page.getByText(app.signIn.errors.rateLimited)),
    ).toBeVisible();
    await expect(page.getByText(app.code.errors.invalid)).toBeHidden();
  });

  test("a wrong code shows a clear error and keeps the person on the code screen", async ({
    page,
  }) => {
    const email = newEmail("wrong");
    await page.goto(`${APP}/sign-in`);
    await page.getByLabel(app.signIn.emailLabel).fill(email);
    const since = Date.now();
    await page.getByRole("button", { name: app.signIn.submit }).click();
    const real = await codeFor(email, since);
    const wrong = real === "000000" ? "111111" : "000000";
    await page.getByLabel(app.code.codeLabel).fill(wrong);
    await page.getByRole("button", { name: app.code.submit }).click();
    // (Next.js has its own hidden route-announcer alert, so filter to ours.)
    await expect(
      page.getByRole("alert").filter({ hasText: app.code.errors.invalid }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in\/code$/);
    await expect(page.getByLabel(app.code.codeLabel)).toHaveAttribute("aria-invalid", "true");
  });

  test("typing before the page has finished loading isn't lost (slow phone connections)", async ({
    page,
  }) => {
    // Hold the app's scripts back so we type into the page before React takes over.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    // Scripts only: stylesheets load first on any real connection (an inline script waits for them).
    await page.route("**/_next/static/chunks/**/*.js", async (route) => {
      await gate;
      await route.continue();
    });
    const email = newEmail("slow");
    await page.goto(`${APP}/sign-in`, { waitUntil: "commit" });
    await page.getByLabel(app.signIn.emailLabel).fill(email);
    release();
    await page.waitForLoadState("load");
    await page.waitForTimeout(500); // React has now taken over the page
    const since = Date.now();
    await page.getByRole("button", { name: app.signIn.submit }).click();
    await expect(page).toHaveURL(/\/sign-in\/code$/);

    const code = await codeFor(email, since);
    let release2!: () => void;
    const gate2 = new Promise<void>((r) => (release2 = r));
    await page.unroute("**/_next/static/chunks/**/*.js");
    // Scripts only: stylesheets load first on any real connection (an inline script waits for them).
    await page.route("**/_next/static/chunks/**/*.js", async (route) => {
      await gate2;
      await route.continue();
    });
    await page.reload({ waitUntil: "commit" });
    await page.getByLabel(app.code.codeLabel).fill(code);
    release2();
    await page.waitForLoadState("load");
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: app.code.submit }).click();
    await expect(page).toHaveURL(/\/onboarding/); // brand-new members start onboarding
  });

  test("an email that isn't an email address is caught with a helpful message", async ({
    page,
  }) => {
    await page.goto(`${APP}/sign-in`);
    await page.getByLabel(app.signIn.emailLabel).fill("temi at example");
    await page.getByRole("button", { name: app.signIn.submit }).click();
    await expect(page.getByText(app.signIn.errors.invalidEmail)).toBeVisible();
    await expect(page).toHaveURL(`${APP}/sign-in`);
  });

  test("'Send a new code' sends another email, and the newest code works", async ({ page }) => {
    const email = newEmail("resend");
    await page.goto(`${APP}/sign-in`);
    await page.getByLabel(app.signIn.emailLabel).fill(email);
    await page.getByRole("button", { name: app.signIn.submit }).click();
    await expect(page).toHaveURL(/\/sign-in\/code$/);
    await page.waitForTimeout(1100); // the email server allows one send per second per address
    const since = Date.now();
    await page.getByRole("button", { name: app.code.resend }).click();
    await expect(page.getByRole("status")).toHaveText(app.code.resent);
    await page.getByLabel(app.code.codeLabel).fill(await codeFor(email, since));
    await page.getByRole("button", { name: app.code.submit }).click();
    await expect(page).toHaveURL(/\/onboarding/); // brand-new members start onboarding
  });

  test("'Use a different email' goes back to the email step", async ({ page }) => {
    await page.goto(`${APP}/sign-in`);
    await page.getByLabel(app.signIn.emailLabel).fill(newEmail("change"));
    await page.getByRole("button", { name: app.signIn.submit }).click();
    await expect(page).toHaveURL(/\/sign-in\/code$/);
    await page.getByRole("link", { name: app.code.changeEmail }).click();
    await expect(page).toHaveURL(`${APP}/sign-in`);
  });

  test("opening the code screen directly (no email yet) goes back to the email step", async ({
    page,
  }) => {
    await page.goto(`${APP}/sign-in/code`);
    await expect(page).toHaveURL(`${APP}/sign-in`);
  });

  test("sign-in screens have no serious accessibility problems and fit the screen", async ({
    page,
  }, testInfo) => {
    await page.goto(`${APP}/sign-in`);
    expect(await seriousA11y(page)).toEqual([]);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `screenshots/app-sign-in-${testInfo.project.name}.png` });
    await page.getByLabel(app.signIn.emailLabel).fill(newEmail("a11y"));
    await page.getByRole("button", { name: app.signIn.submit }).click();
    await expect(page).toHaveURL(/\/sign-in\/code$/);
    expect(await seriousA11y(page)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(0);
    await page.screenshot({ path: `screenshots/app-enter-code-${testInfo.project.name}.png` });
  });
});

test.describe("members-only app", () => {
  for (const tab of ["/discover", "/likes", "/chats", "/profile"]) {
    test(`signed-out visitors to ${tab} are sent to sign in`, async ({ page }) => {
      await page.goto(`${APP}${tab}`);
      await expect(page).toHaveURL(`${APP}/sign-in?next=${encodeURIComponent(tab)}`);
    });
  }

  test("after signing in, people land on the page they were trying to open", async ({ page }) => {
    await page.goto(`${APP}/likes`);
    await expect(page).toHaveURL(/\/sign-in\?next=%2Flikes$/);
    await signIn(page, newEmail("return"), page.url());
    await expect(page).toHaveURL(`${APP}/likes`);
  });

  test("a crafted ?next= can't send people to another site", async ({ page }) => {
    await signIn(
      page,
      newEmail("evil"),
      `${APP}/sign-in?next=${encodeURIComponent("//evil.example")}`,
    );
    await expect(page).toHaveURL(`${APP}/discover`);
  });

  test("signing out ends the session", async ({ page }) => {
    await signIn(page, newEmail("out"));
    await page.goto(`${APP}/settings`);
    await page.getByRole("button", { name: app.settings.signOut }).click();
    await expect(page).toHaveURL(`${APP}/sign-in`);
    await page.goto(`${APP}/discover`);
    await expect(page).toHaveURL(/\/sign-in\?next=/);
  });

  test("a forged session cookie doesn't get anyone in", async ({ page, context }) => {
    await context.addCookies([
      {
        name: "sb-127-auth-token",
        value: "base64-eyJhY2Nlc3NfdG9rZW4iOiJmb3JnZWQifQ",
        domain: "app.localhost",
        path: "/",
      },
    ]);
    await page.goto(`${APP}/discover`);
    await expect(page).toHaveURL(/\/sign-in\?next=/);
  });
});
