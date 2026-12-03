import { describe, expect, it } from "vitest";
import { roundTrip, tripLabel } from "@/lib/location/trip";

describe("roundTrip: trip times are shown rounded, never exact", () => {
  it("rounds to the nearest 5 minutes", () => {
    expect(roundTrip(7)).toBe(5);
    expect(roundTrip(13)).toBe(15);
    expect(roundTrip(54)).toBe(55);
  });
  it("keeps 0 for the same area, and at least 5 otherwise", () => {
    expect(roundTrip(0)).toBe(0);
    expect(roundTrip(2)).toBe(5);
  });
});

describe("tripLabel: what a card says about where someone is", () => {
  it("names the area and a rounded trip time", () => {
    expect(tripLabel("Yaba", 23)).toBe("Yaba · ~25 min away");
  });
  it("says 'your area' when it's the same area", () => {
    expect(tripLabel("Yaba", 0)).toBe("Yaba · your area");
  });
  it("shows hours for long trips", () => {
    expect(tripLabel("Ajah", 123)).toBe("Ajah · ~2 hr away");
    expect(tripLabel("Ikorodu", 98)).toBe("Ikorodu · ~1 hr 40 min away");
  });
  it("shows just the area when the trip time is unknown", () => {
    expect(tripLabel("Lagos Island", null)).toBe("Lagos Island");
  });
});

describe("tripTime", () => {
  it("rounds like the deck, for a date card", async () => {
    const { tripTime } = await import("@/lib/location/trip");
    expect(tripTime(22)).toBe("~20 min");
    expect(tripTime(0)).toBe("nearby");
    expect(tripTime(74)).toBe("~1 hr 10 min");
    expect(tripTime(null)).toBe("");
  });
});
