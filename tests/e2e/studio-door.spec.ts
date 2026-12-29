import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";
import {
  addToTeam,
  createMember,
  doorTicketOf,
  hasDataApi,
  makeOrganiser,
  makeTicketedEvent,
  savePayouts,
  setEventTimes,
  ticketSoldTo,
} from "./support/admin";
import { newEmail } from "./support/mailbox";
import { APP, signIn } from "./support/sign-in";

const D = app.studio.door;
const MIN = 60_000;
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

/** Start the event `minutes` from now (4 hours long). */
const startIn = (id: string, minutes: number) =>
  setEventTimes(
    id,
    new Date(Date.now() + minutes * MIN),
    new Date(Date.now() + (minutes + 240) * MIN),
  );

/** Type a ticket code by hand and read the answer. */
async function check(page: Page, code: string, answer: string) {
  await page.getByLabel(D.token).fill(code);
  await page.getByRole("button", { name: D.scan }).click();
  await expect(page.getByRole("status")).toHaveText(answer);
}

test("the organiser and their door scan tickets at the door", async ({ page, browser }) => {
  const tag = Math.random().toString(36).slice(2, 6);
  const name = `Scan Night ${tag}`;

  const email = newEmail(`boss${tag}`);
  await signIn(page, email);
  const organiser = await makeOrganiser(email, `Scans ${tag}`);
  await savePayouts(organiser);
  const event = await makeTicketedEvent(organiser, name);
  const other = await makeTicketedEvent(organiser, `Other Night ${tag}`);
  const [ada, bola] = [
    await createMember({ firstName: "Ada", area: "Yaba" }),
    await createMember({ firstName: "Bola", area: "Yaba" }),
  ];
  await ticketSoldTo(event.id, event.standard, ada);
  await ticketSoldTo(event.id, event.vip, bola);
  await ticketSoldTo(other.id, other.standard, ada);

  // Two days out: no scanner link yet.
  await page.goto(`${APP}/studio`);
  const card = page.getByTestId("org-event").filter({ hasText: name });
  await expect(card).toBeVisible();
  await expect(card.getByRole("link", { name: D.open })).toHaveCount(0);

  // Ninety minutes ahead the link shows, but nothing scans until an hour before.
  await startIn(event.id, 90);
  await page.reload();
  await card.getByRole("link", { name: D.open }).click();
  await expect(page).toHaveURL(new RegExp(`/studio/events/${event.id}/door$`));
  await expect(
    page.getByRole("heading", { level: 1, name: D.title.replace("{event}", name) }),
  ).toBeVisible();
  const adas = await doorTicketOf(event.id, ada);
  await check(page, adas.token, D.notOpen);

  await startIn(event.id, 30);
  const welcome = D.ok.replace("{name}", "Ada").replace("{ticket}", "Standard");
  await check(page, adas.token, welcome);
  await expect(page.getByLabel(D.token)).toHaveValue("");
  await axe(page);
  expect((await doorTicketOf(event.id, ada)).checkedIn).toBe(true);
  await check(page, adas.token, D.already.replace("{name}", "Ada").replace("{ticket}", "Standard"));
  await check(page, (await doorTicketOf(other.id, ada)).token, D.wrongEvent);
  await check(page, "not-a-ticket", D.unknown);
  await axe(page);

  // Someone on the door, from "Events I help with".
  const doorContext = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const door = await doorContext.newPage();
  const doorEmail = newEmail(`scan${tag}`);
  await signIn(door, doorEmail);
  await door.goto(`${APP}/studio/events/${event.id}/door`);
  await expect(door.getByLabel(D.token)).toHaveCount(0); // not on the team yet
  await addToTeam(organiser, doorEmail, "door");
  await door.goto(`${APP}/studio`);
  const row = door.locator(`#helping-event-${event.id}`);
  await axe(door);
  await row.getByRole("link", { name: D.open }).click();
  // Typed from what's printed under the holder's QR.
  const printed = (await doorTicketOf(event.id, bola)).token.slice(0, 8).toUpperCase();
  await check(
    door,
    `${printed.slice(0, 4)} ${printed.slice(4)}`,
    D.ok.replace("{name}", "Bola").replace("{ticket}", "VIP"),
  );
  // Every browser with a camera can scan: its own QR reader, or ours.
  await expect(door.getByRole("button", { name: D.camera })).toBeVisible();
  await axe(door);
  await doorContext.close();
});
