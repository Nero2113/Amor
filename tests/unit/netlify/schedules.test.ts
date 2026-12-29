import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// What the launch checklist promises for each job (UTC; Lagos is UTC+1).
const WANT: Record<string, string> = {
  "erase-accounts": "15 2 * * *",
  "expire-matches": "*/15 * * * *",
  "date-reminders": "*/15 * * * *",
  "date-night": "0 18 * * 5",
  mixers: "*/5 * * * *",
  plus: "0 * * * *",
  cities: "*/5 * * * *",
};

describe("Netlify runs every background job on its schedule", () => {
  const routes = readdirSync("src/app/app/api/jobs").sort();
  const fns = Object.fromEntries(
    readdirSync("netlify/functions")
      .filter((f) => f.startsWith("job-"))
      .map((f) => {
        const src = readFileSync(`netlify/functions/${f}`, "utf8");
        return [src.match(/callJob\("([a-z-]+)"/)?.[1], src.match(/schedule: "([^"]+)"/)?.[1]];
      }),
  );
  it("has one scheduled function per job route", () => {
    expect(Object.keys(fns).sort()).toEqual(routes);
  });
  it("runs each on the agreed schedule", () => {
    expect(fns).toEqual(WANT);
  });
});
