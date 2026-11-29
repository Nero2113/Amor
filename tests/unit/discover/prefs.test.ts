import { describe, expect, it } from "vitest";
import { parseAgeRange } from "@/lib/discover/prefs";

describe("parseAgeRange: the age range someone wants to see", () => {
  it("accepts a sensible range", () => {
    expect(parseAgeRange("25", "35")).toEqual({ ok: true, value: { ageMin: 25, ageMax: 35 } });
  });
  it("swaps an upside-down range instead of refusing it", () => {
    expect(parseAgeRange("40", "30")).toEqual({ ok: true, value: { ageMin: 30, ageMax: 40 } });
  });
  it("keeps ages between 18 and 99", () => {
    expect(parseAgeRange("16", "120")).toEqual({ ok: true, value: { ageMin: 18, ageMax: 99 } });
  });
  it("refuses anything that isn't a number", () => {
    expect(parseAgeRange("abc", "30")).toEqual({
      ok: false,
      error: "Choose ages between 18 and 99.",
    });
    expect(parseAgeRange("", "")).toEqual({ ok: false, error: "Choose ages between 18 and 99." });
  });
});
