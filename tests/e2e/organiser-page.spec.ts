import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  activateProfile,
  createMember,
  followersOf,
  hasDataApi,
  makeOrganiserOf,
  makeTicketedEvent,
  pushLogFor,
  removeOrganiser,
  setEventTimes,
} from "./support/admin";
import { TEST_CRON_SECRET } from "./support/jobs";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const O = app.organiserPage;
const DAY = 86400_000;
test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(async () => {
  test.skip(!(await hasDataApi()), "needs the Supabase data API (runs in CI on real Supabase)");
});

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")).map((v) => v.id),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("a member opens an organiser's page from an event, follows and hears about the next one", async ({
  page,
  request,
}) => {
  const tag = Math.random().toString(36).slice(2, 8);
  const organisation = `Vibes ${tag}`;
  const organiser = await createMember({ firstName: "Organiser", area: "Ikoyi" });
  await makeOrganiserOf(organiser, organisation);
  const old = await makeTicketedEvent(organiser, `Old Party ${tag}`);
  await setEventTimes(old.id, new Date(Date.now() - 5 * DAY), new Date(Date.now() - 4.9 * DAY));
  const next = await makeTicketedEvent(organiser, `Next Party ${tag}`);

  const email = newEmail(`ada${tag}`);
  await signIn(page, email);
  const me = await activateProfile(email, { firstName: `Ada${tag}`, area: "Yaba" });

  await page.goto(`${APP}/events/${next.id}`);
  await page.getByRole("link", { name: organisation }).click();
  await expect(page).toHaveURL(new RegExp(`/o/vibes-${tag}$`));
  await expect(page.getByRole("heading", { name: organisation, level: 1 })).toBeVisible();
  await expect(page.getByText(O.badge)).toBeVisible();
  await expect(page.getByTestId("event")).toContainText(`Next Party ${tag}`);
  await expect(page.getByTestId("past-event")).toContainText(`Old Party ${tag}`);
  await expect(page.getByTestId("followers")).toHaveCount(0);
  // Nothing about the person behind the organisation.
  await expect(page.locator("body")).not.toContainText("Test Organiser");
  await axe(page);

  await page.getByRole("button", { name: O.follow, exact: true }).click();
  await expect(page.getByRole("button", { name: O.following })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: O.following })).toBeVisible();

  // With nine others, the count shows.
  const others = await Promise.all(
    Array.from({ length: 9 }, (_, i) => createMember({ firstName: `F${i}`, area: "Yaba" })),
  );
  await followersOf(organiser, others);
  await page.reload();
  await expect(page.getByTestId("followers")).toHaveText(O.followers.replace("{n}", "10"));
  await axe(page);

  // Publishing a new event: followers get one push, sent by the mixers job.
  await makeTicketedEvent(organiser, `Third Party ${tag}`);
  // Straight to the server with the app's host, wherever *.localhost resolves.
  const job = await request.post("http://127.0.0.1:3000/api/jobs/mixers", {
    headers: { host: "app.localhost:3000", authorization: `Bearer ${TEST_CRON_SECRET}` },
  });
  expect(job.ok()).toBe(true);
  await expect
    .poll(async () => (await pushLogFor(me)).filter((p) => p.kind === "organiser_event").length)
    .toBe(1);

  await page.getByRole("button", { name: O.following }).click();
  await expect(page.getByRole("button", { name: O.follow, exact: true })).toBeVisible();

  await removeOrganiser(organiser);
  await page.goto(`${APP}/o/vibes-${tag}`);
  await expect(page.getByText("This page could not be found")).toBeVisible();
});
