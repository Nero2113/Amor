import { describe, expect, it } from "vitest";
import { naira } from "../../../src/lib/mixers/types";

describe("naira", () => {
  it("shows whole naira without kobo, and kobo when there are some", () => {
    expect(naira(1000000)).toBe("₦10,000");
    expect(naira(25381)).toBe("₦253.81");
    expect(naira(1025381)).toBe("₦10,253.81");
    expect(naira(2548220)).toBe("₦25,482.20");
  });
});
