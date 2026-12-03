import { describe, expect, it } from "vitest";
import { lagosLabel, slotOptions, validTime } from "@/lib/dates/times";

// Friday 4 Dec 2026, 12:00 in Lagos.
const now = new Date("2026-12-04T11:00:00Z");
const at = (lagos: string) => new Date(`${lagos}+01:00`).toISOString();

describe("lagosLabel", () => {
  it("says the day and time in Lagos", () => {
    expect(lagosLabel("2026-12-05T13:00:00Z")).toBe("Sat 5 Dec, 2:00pm");
    expect(lagosLabel("2026-12-05T21:30:00Z")).toBe("Sat 5 Dec, 10:30pm");
    expect(lagosLabel("2026-12-06T23:30:00Z")).toBe("Mon 7 Dec, 12:30am");
  });
});

describe("slotOptions", () => {
  const days = slotOptions(now);
  it("offers the next 14 days, starting with today's next half hour", () => {
    expect(days[0]!.starts[0]).toBe(at("2026-12-04T12:30:00"));
    expect(days).toHaveLength(15); // today (rest of it) … 18 Dec (until noon)
    expect(days.at(-1)!.starts.at(-1)).toBe(at("2026-12-18T12:00:00"));
  });
  it("starts run on the half hour from 07:00 to 22:00 in Lagos", () => {
    const sat = days.find((d) => d.label === "Sat 5 Dec")!;
    expect(sat.starts[0]).toBe(at("2026-12-05T07:00:00"));
    expect(sat.starts.at(-1)).toBe(at("2026-12-05T22:00:00"));
    expect(sat.starts).toHaveLength(31);
  });
});

describe("validTime", () => {
  it("is 1 to 6 hours, on the half hour, 07:00–22:00, within 14 days, in the future", () => {
    const t = (s: string, e: string) => ({ startsAt: at(s), endsAt: at(e) });
    expect(validTime(t("2026-12-05T14:00:00", "2026-12-05T16:00:00"), now)).toBe(true);
    expect(validTime(t("2026-12-05T14:00:00", "2026-12-05T14:45:00"), now)).toBe(false);
    expect(validTime(t("2026-12-05T14:00:00", "2026-12-05T21:00:00"), now)).toBe(false);
    expect(validTime(t("2026-12-05T22:00:00", "2026-12-06T00:00:00"), now)).toBe(true);
    expect(validTime(t("2026-12-05T22:30:00", "2026-12-06T00:30:00"), now)).toBe(false);
    expect(validTime(t("2026-12-05T14:15:00", "2026-12-05T16:15:00"), now)).toBe(false);
    expect(validTime(t("2026-12-18T11:30:00", "2026-12-18T13:30:00"), now)).toBe(true);
    expect(validTime(t("2026-12-18T12:30:00", "2026-12-18T14:30:00"), now)).toBe(false);
    expect(validTime(t("2026-12-04T11:30:00", "2026-12-04T13:30:00"), now)).toBe(false);
  });
});
