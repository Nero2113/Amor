import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import app from "../../src/content/app.json";

const APP = "http://app.localhost:3000";
const A = app.moderation.mixers;
const serious = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations
    .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
    .map((v) => v.id);

test("staff create a mixer with Standard and VIP classes (preview)", async ({ page }, testInfo) => {
  await page.goto(`${APP}/moderation/mixers/sample`);
  await expect(page.getByRole("heading", { level: 1, name: A.title })).toBeVisible();
  await page.getByRole("button", { name: A.new }).click();
  const form = page.getByRole("dialog", { name: A.form.title });
  await form.getByLabel(A.form.name).fill("January Mixer");
  await form.getByLabel(A.form.venue).fill("The Garden Room");
  await form.getByLabel(A.form.area).selectOption({ index: 1 });
  await form.getByLabel(A.form.starts).fill("2027-01-16T18:00");
  const classes = form.getByTestId("class-form");
  await classes.nth(0).getByLabel(A.form.className).fill("Standard");
  await classes.nth(0).getByLabel(A.form.price).fill("10000");
  await classes.nth(0).getByLabel(A.form.places, { exact: true }).fill("100");
  await classes.nth(0).getByLabel(A.form.perks).fill("Entry and name tag");
  await form.getByRole("button", { name: A.form.addClass }).click();
  await classes.nth(1).getByLabel(A.form.className).fill("VIP");
  await classes.nth(1).getByLabel(A.form.price).fill("25000");
  await classes.nth(1).getByLabel(A.form.split).check();
  await classes.nth(1).getByLabel(A.form.men, { exact: true }).fill("10");
  await classes.nth(1).getByLabel(A.form.women, { exact: true }).fill("10");
  await classes.nth(1).getByLabel(A.form.perks).fill("Reserved seating\nAfter-party");
  await classes.nth(1).getByLabel(A.form.vipSee).check();
  await classes.nth(1).getByLabel(A.form.vipSit).check();
  await page.screenshot({
    path: `screenshots/mixer-editor-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
  await form.getByRole("button", { name: A.form.save }).click();
  await expect(form.getByRole("status")).toHaveText(A.form.saved);
  await form.getByRole("button", { name: app.discover.deck.close }).click();
  await expect(page.getByTestId("admin-mixer").filter({ hasText: "January Mixer" })).toBeVisible();
});

test("a sold class's price is locked; cancelling asks for a reason and says everyone is refunded (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/moderation/mixers/sample`);
  const dec = page.getByTestId("admin-mixer").filter({ hasText: "December Mixer" });
  await dec.getByRole("button", { name: A.edit.replace("{mixer}", "December Mixer") }).click();
  const form = page.getByRole("dialog", { name: A.form.title });
  await expect(form.getByTestId("class-form").first().getByLabel(A.form.price)).toBeDisabled();
  await expect(form.getByText(A.form.priceLocked).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await dec.getByRole("button", { name: A.cancel }).click();
  await expect(dec.getByText(A.cancelNote)).toBeVisible();
  await dec.getByLabel(A.cancelReason).fill("The venue fell through");
  await dec.getByRole("button", { name: A.cancelConfirm }).click();
  await expect(dec).toContainText(A.cancelled);
});

test("the door: scan a ticket once, see seat pairs, remove a ticket without refund (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/moderation/mixers/door-sample`);
  await page.getByLabel(A.door.token).fill("sample-ticket-ayo");
  await page.getByRole("button", { name: A.door.scan }).click();
  await expect(page.getByRole("status")).toContainText(
    A.door.ok.replace("{name}", "Ayo").replace("{class}", "VIP"),
  );
  await page.getByLabel(A.door.token).fill("sample-ticket-ayo");
  await page.getByRole("button", { name: A.door.scan }).click();
  await expect(page.getByRole("status")).toContainText(
    A.door.used.replace("{name}", "Ayo").replace("{class}", "VIP"),
  );
  await page.getByLabel(A.door.token).fill("sample-ticket-january");
  await page.getByRole("button", { name: A.door.scan }).click();
  await expect(page.getByRole("status")).toContainText(
    A.door.otherMixer.replace("{mixer}", "January Mixer"),
  );
  await page.getByLabel(A.door.token).fill("nonsense");
  await page.getByRole("button", { name: A.door.scan }).click();
  await expect(page.getByRole("status")).toContainText(A.door.wrong);
  const ayo = page.getByTestId("door-row").filter({ hasText: /^Ayo/ });
  await expect(ayo).toContainText(A.door.seatWith.replace("{names}", "Bunmi"));
  const tolu = page.getByTestId("door-row").filter({ hasText: "Tolu" });
  await tolu.getByRole("button", { name: A.door.remove }).click();
  await expect(tolu.getByText(A.door.removeNote)).toBeVisible();
  await tolu.getByLabel(A.door.removeReason).fill("Harassed staff");
  await tolu.getByRole("button", { name: A.door.removeConfirm }).click();
  await expect(page.getByTestId("door-row").filter({ hasText: "Tolu" })).toHaveCount(0);
  await page.screenshot({
    path: `screenshots/mixer-door-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
});

test("staff see payments that need a person and can retry a failed refund (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/moderation/mixers/sample`);
  const row = page.getByTestId("attention").filter({ hasText: A.attention.status.refund_failed });
  await expect(row).toContainText("amor_");
  await row.getByRole("button", { name: A.attention.retry }).click();
  await expect(row).toContainText(A.attention.retried);
});

test("the editor: short and long descriptions, and pictures to reorder or remove (preview)", async ({
  page,
}, testInfo) => {
  await page.goto(`${APP}/moderation/mixers/sample`);
  await page
    .getByTestId("admin-mixer")
    .filter({ hasText: "December Mixer" })
    .getByRole("button", { name: A.edit.replace("{mixer}", "December Mixer") })
    .click();
  const form = page.getByRole("dialog", { name: A.form.title });
  await expect(form.getByLabel(A.form.short)).toHaveAttribute("maxlength", "120");
  await expect(form.getByLabel(A.form.long)).toHaveAttribute("maxlength", "2000");
  await expect(form.getByText(A.form.picturesNote)).toBeVisible();
  const pics = form.getByTestId("admin-photo");
  await expect(pics).toHaveCount(2);
  const second = await pics.nth(1).getByRole("img").getAttribute("src");
  await pics.nth(1).getByRole("button", { name: A.form.moveEarlier }).click();
  await expect(pics.nth(0).getByRole("img")).toHaveAttribute("src", second!);
  await pics.nth(1).getByRole("button", { name: A.form.removePicture }).click();
  await expect(pics).toHaveCount(1);
  await page.screenshot({
    path: `screenshots/mixer-editor-photos-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(await serious(page)).toEqual([]);
});

test("a picture upload that fails says so and doesn't leave the editor stuck (preview)", async ({
  page,
}) => {
  await page.goto(`${APP}/moderation/mixers/sample`);
  await page
    .getByTestId("admin-mixer")
    .filter({ hasText: "December Mixer" })
    .getByRole("button", { name: A.edit.replace("{mixer}", "December Mixer") })
    .click();
  const form = page.getByRole("dialog", { name: A.form.title });
  await form.getByLabel(A.form.addPicture).setInputFiles({
    name: "rooftop.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
  });
  await expect(form.getByText(A.failed)).toBeVisible();
  await expect(form.getByLabel(A.form.addPicture)).toBeEnabled();
  await expect(form.getByRole("button", { name: A.form.removePicture }).first()).toBeEnabled();
});
