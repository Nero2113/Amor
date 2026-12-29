import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const O = app.organise;
const S = app.studio;
// A tiny real PNG, made up (never a real person).
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function clean(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  expect(
    r.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
}

test("Studio: its own header with a way back to Amor; apply, then approved (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/studio/sample`);
  await expect(
    page.getByRole("banner").getByRole("link", { name: app.nav.backToAmor }),
  ).toHaveAttribute("href", "/discover");
  await expect(page.getByRole("banner")).toContainText(S.short);
  await expect(page.getByRole("heading", { level: 1, name: O.applyTitle })).toBeVisible();
  await page.getByLabel(O.fields.name).fill("Tobi");
  await page.getByLabel(O.fields.organisation).fill("Lagos Vibes");
  await page.getByLabel(O.fields.phone).fill("(0803) 123-4567");
  await page.getByLabel(O.fields.link, { exact: false }).fill("https://instagram.com/lagosvibes");
  await page.getByRole("button", { name: O.apply }).click();
  await expect(page.getByText(O.pending)).toBeVisible();
  await page.getByRole("button", { name: "Preview: approve" }).click();
  await expect(page.getByRole("heading", { name: O.eventsTitle })).toBeVisible();
  await clean(page);
});

test("Studio: the decision card, then a new event in 4 steps with a poster that waits for a check (preview)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/studio/sample?as=approved`);
  const notice = page.getByRole("status", { name: S.notice.approvedTitle });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: S.notice.gotIt }).click();
  await expect(notice).toHaveCount(0);

  await page.getByRole("button", { name: O.newEvent }).click();
  const sheet = page.getByRole("dialog", { name: O.form.title });
  await expect(sheet).toContainText(S.stepOf.replace("{n}", "1"));
  await sheet.getByLabel(O.form.name).fill("Games Night");
  await sheet.getByLabel(S.form.category).selectOption({ label: S.categories.games });
  await sheet.getByLabel(O.form.venue).fill("Bature Brewery");
  await sheet.getByLabel(O.form.date).selectOption({ index: 2 });
  await sheet.getByLabel(O.form.start).selectOption({ label: "7:00pm" });
  // No neighbourhood is picked for you (it once quietly said Agege): choose one to go on.
  await expect(sheet.getByLabel(O.form.area)).toHaveValue("");
  await sheet.getByRole("button", { name: S.next }).click();
  await expect(sheet.getByText(O.form.needArea)).toBeVisible();
  await expect(sheet).toContainText(S.stepOf.replace("{n}", "1"));
  await sheet.getByLabel(O.form.area).selectOption({ label: "Yaba" });
  await sheet.getByRole("button", { name: S.next }).click();

  await expect(sheet).toContainText(S.stepOf.replace("{n}", "2"));
  await expect(sheet).toContainText(S.form.checkNote);
  await sheet
    .getByLabel(S.form.poster, { exact: true })
    .setInputFiles({ name: "poster.png", mimeType: "image/png", buffer: PNG });
  await expect(sheet.getByRole("img", { name: S.form.poster })).toBeVisible();
  await sheet.getByRole("button", { name: S.next }).click();

  await expect(sheet).toContainText(S.stepOf.replace("{n}", "3"));
  await sheet.getByLabel(O.form.description).fill("Board games, cards and good people.");
  await sheet.getByRole("radio", { name: S.form.paid }).check();
  await sheet.getByLabel(S.form.amount).fill("5000");
  await sheet.getByLabel(O.form.link).fill("https://lagosvibes.example/games");
  await sheet.getByLabel(S.form.dressCode).fill("Smart casual");
  await sheet.getByLabel(S.form.ageMin).fill("21");
  await sheet.getByLabel(S.form.ageMax).fill("35");
  await sheet.getByLabel(S.form.capacity).fill("60");
  await sheet.getByRole("button", { name: S.next }).click();

  await expect(sheet).toContainText(S.stepOf.replace("{n}", "4"));
  for (const text of [
    "Games Night",
    S.categories.games,
    "₦5,000",
    "Smart casual",
    "Ages 21–35",
    "60 places",
  ])
    await expect(sheet).toContainText(text);
  await page.screenshot({ path: `screenshots/studio-preview-${testInfo.project.name}.png` });
  await clean(page);
  await sheet.getByRole("button", { name: S.publish }).click();

  const made = page.getByTestId("org-event").filter({ hasText: "Games Night" });
  await expect(made).toContainText(S.chips.waiting.replace("{kind}", S.chips.poster));
  await expect(made.getByTestId("event-code")).toHaveText(/^[A-HJ-NP-Z2-9]{6}$/);
  // An older event's declined trailer says why.
  await expect(page.getByTestId("org-event").filter({ hasText: "Afrobeats Night" })).toContainText(
    S.chips.declined
      .replace("{kind}", S.chips.trailer)
      .replace("{reason}", "Shows people who didn't agree to be filmed"),
  );
  expect(calls).toEqual([]);
});

test("Studio: a declined applicant sees why and may apply again; a removed organiser can't (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/studio/sample?as=declined`);
  await expect(page.getByRole("status", { name: S.notice.declinedTitle })).toContainText(
    "We couldn't check your page",
  );
  await expect(page.getByRole("button", { name: O.apply })).toBeVisible();
  await page.goto(`${APP}/studio/sample?as=removed`);
  await expect(page.getByRole("status", { name: S.notice.removedTitle })).toContainText(
    "Fake events",
  );
  await expect(page.getByRole("button", { name: O.apply })).toHaveCount(0);
  await clean(page);
});

test("old organise links open the Studio (preview)", async ({ page }) => {
  await page.goto(`${APP}/organise/sample`);
  await expect(page).toHaveURL(/\/studio\/sample/);
});
