import { describe, expect, it } from "vitest";
import { lagosLabel } from "@/lib/dates/times";

describe("lagosLabel", () => {
  it("says the day and time in Lagos", () => {
    expect(lagosLabel("2026-12-05T13:00:00Z")).toBe("Sat 5 Dec, 2:00pm");
    expect(lagosLabel("2026-12-05T21:30:00Z")).toBe("Sat 5 Dec, 10:30pm");
    expect(lagosLabel("2026-12-06T23:30:00Z")).toBe("Mon 7 Dec, 12:30am");
  });
});
