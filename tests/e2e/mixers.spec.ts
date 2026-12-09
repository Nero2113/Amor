import { expect, test, type Browser } from "@playwright/test";
import app from "../../src/content/app.json";
import { activateProfile, hasDataApi, makeMixer, makeStaff } from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const M = app.mixers;
const A = app.moderation.mixers;
const P = app.settings.purchases;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

async function member(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = newEmail(name.toLowerCase());
  await signIn(page, email);
  await activateProfile(email, {
    firstName: name,
    gender: "woman",
    interestedIn: ["men"],
    area: "Yaba",
  });
  return page;
}
const runJob = (request: import("@playwright/test").APIRequestContext) =>
  request.post(`${APP}/api/jobs/mixers`, {
    headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
  });

test("buying a mixer ticket through Paystack, the last place, and a cancellation refund", async ({
  browser,
  isMobile,
  request,
}) => {
  test.skip(isMobile, "one size is enough for the multi-person flow (the previews cover phones)");
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Test Mixer ${tag}`;
  const mixerId = await makeMixer(name);

  // Ada buys the only women's VIP place on (stand-in) Paystack's page.
  const ada = await member(browser, `Ada${tag}`);
  await ada.goto(`${APP}/mixers/${mixerId}`);
  const vip = ada.getByTestId("class").filter({ hasText: "VIP" });
  await expect(vip).toContainText(
    M.priceWithFee.replace("{price}", "₦25,000").replace("{fee}", "₦482.24"),
  );
  await vip.getByRole("button", { name: M.buy }).click();
  await expect(ada).toHaveURL(/127\.0\.0\.1:4010\/checkout\//);
  await ada.getByRole("button", { name: "Pay (test)" }).click();
  await expect(ada).toHaveURL(new RegExp(`/mixers/${mixerId}\\?paid=amor_`));
  const ticket = ada.getByTestId("ticket");
  await expect(ticket).toBeVisible({ timeout: 20_000 });
  await expect(ticket).toContainText("VIP");
  await expect(ticket.locator("svg")).toBeVisible();

  // Bola can't take the same place: she can join the waitlist instead.
  const bola = await member(browser, `Bola${tag}`);
  await bola.goto(`${APP}/mixers/${mixerId}`);
  await expect(
    bola.getByTestId("class").filter({ hasText: "VIP" }).getByRole("button", { name: M.join }),
  ).toBeVisible();

  // Nothing else in Amor asks Bola, who never paid, for money.
  for (const path of ["/discover", "/likes", "/chats"]) {
    await bola.goto(`${APP}${path}`);
    await expect(bola).toHaveURL(new RegExp(`${path}$`));
    await expect(bola.getByText(/Paystack|₦/)).toHaveCount(0);
  }

  // An admin cancels the mixer: Ada's payment is refunded, fee included.
  const staff = await (await browser.newContext()).newPage();
  const staffEmail = newEmail("mixer-admin");
  await signIn(staff, staffEmail);
  await makeStaff(staffEmail, "admin");
  await staff.goto(`${APP}/moderation/mixers`);
  const row = staff.getByTestId("admin-mixer").filter({ hasText: name });
  await row.getByRole("button", { name: A.cancel }).click();
  await row.getByLabel(A.cancelReason).fill("Venue fell through");
  await row.getByRole("button", { name: A.cancelConfirm }).click();
  await expect(row).toContainText(A.cancelled);

  await expect(async () => {
    expect((await runJob(request)).ok()).toBe(true);
    await ada.goto(`${APP}/settings/purchases`);
    await expect(ada.getByTestId("purchase").filter({ hasText: name })).toContainText(
      P.status.refunded,
      {
        timeout: 2000,
      },
    );
  }).toPass({ timeout: 30_000 });
  await expect(ada.getByTestId("purchase").filter({ hasText: name })).toContainText("₦25,482.24");
});
