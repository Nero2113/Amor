import type { Page } from "@playwright/test";
import app from "../../../src/content/app.json";

const O = app.organise;
const S = app.studio;

/** Walk Organiser Studio's 4 steps and publish (an optional poster on the Look step). */
export async function publishEvent(
  page: Page,
  {
    name,
    venue = "Test Venue",
    link = "https://example.com/event",
    poster,
  }: {
    name: string;
    venue?: string;
    link?: string;
    poster?: Buffer;
  },
) {
  await page.getByRole("button", { name: O.newEvent }).click();
  const sheet = page.getByRole("dialog", { name: O.form.title });
  await sheet.getByLabel(O.form.name).fill(name);
  await sheet.getByLabel(O.form.venue).fill(venue);
  await sheet.getByLabel(O.form.area).selectOption({ index: 1 });
  await sheet.getByRole("button", { name: S.next }).click();
  if (poster)
    await sheet
      .getByLabel(S.form.poster, { exact: true })
      .setInputFiles({ name: "poster.jpg", mimeType: "image/jpeg", buffer: poster });
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByLabel(O.form.link).fill(link);
  await sheet.getByRole("button", { name: S.next }).click();
  await sheet.getByRole("button", { name: S.publish }).click();
  await sheet.waitFor({ state: "hidden" });
}
