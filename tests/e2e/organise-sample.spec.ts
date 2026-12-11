import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const O = app.organise;

test("organisers: apply, then create an event with a code, a new code and a QR poster (preview)", async ({
  page,
}, testInfo) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) calls.push(r.url());
  });
  await page.goto(`${APP}/organise/sample`);
  // Apply
  await expect(page.getByRole("heading", { level: 1, name: O.applyTitle })).toBeVisible();
  await page.getByLabel(O.fields.name).fill("Tobi");
  await page.getByLabel(O.fields.organisation).fill("Lagos Vibes");
  await page.getByLabel(O.fields.phone).fill("call me");
  await page.getByLabel(O.fields.link, { exact: false }).fill("https://instagram.com/lagosvibes");
  await page.getByRole("button", { name: O.apply }).click();
  await expect(page.getByText(O.problems.phone)).toBeVisible();
  await page.getByLabel(O.fields.phone).fill("(0803) 123-4567");
  await page.getByLabel(O.fields.link, { exact: false }).fill("https://instagram.com/lagosvibes");
  await page.getByRole("button", { name: O.apply }).click();
  await expect(page.getByText(O.pending)).toBeVisible();
  // The preview approves straight away: the dashboard.
  await page.getByRole("button", { name: "Preview: approve" }).click();
  await expect(page.getByRole("heading", { name: O.eventsTitle })).toBeVisible();
  const tickets = page.getByTestId("org-event");
  await expect(tickets).toHaveCount(2);
  await expect(tickets.first()).toContainText(O.checkinsLater);
  await expect(tickets.first().getByRole("button", { name: O.edit })).toBeVisible();
  // Once check-in has opened an event can't be edited; after it ends, the count shows.
  const past = tickets.filter({ hasText: "Gallery Night" });
  await expect(past).toContainText(O.checkins.replace("{n}", "23"));
  await expect(past.getByRole("button", { name: O.edit })).toHaveCount(0);
  // Create an event
  await page.getByRole("button", { name: O.newEvent }).click();
  const form = page.getByRole("dialog", { name: O.form.title });
  await form.getByLabel(O.form.name).fill("Amapiano Sunday");
  await form.getByLabel(O.form.venue).fill("Quilox");
  await form.getByLabel(O.form.date).selectOption({ index: 2 });
  await form.getByLabel(O.form.start).selectOption({ label: "8:00pm" });
  await form.getByLabel(O.form.link).fill("https://lagosvibes.example/amapiano");
  await form.getByRole("button", { name: O.form.save }).click();
  await expect(tickets).toHaveCount(3);
  const made = tickets.filter({ hasText: "Amapiano Sunday" });
  const code = made.getByTestId("event-code");
  await expect(code).toHaveText(/^[A-HJ-NP-Z2-9]{6}$/);
  const before = await code.innerText();
  await made.getByRole("button", { name: O.newCode }).click();
  await expect(code).not.toHaveText(before);
  // Poster
  await made.getByRole("button", { name: O.poster }).click();
  const poster = page.getByTestId("poster");
  await expect(poster).toContainText("Amapiano Sunday");
  await expect(poster).toContainText(await code.innerText());
  await expect(poster.getByRole("img", { name: O.posterScan })).toBeVisible();
  await page.screenshot({ path: `screenshots/organise-poster-${testInfo.project.name}.png` });
  await new AxeBuilder({ page })
    .analyze()
    .then((r) =>
      expect(
        r.violations
          .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
          .map((v) => v.id),
      ).toEqual([]),
    );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  expect(calls).toEqual([]);
});
