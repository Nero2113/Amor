import { describe, expect, it } from "vitest";
import { nearestArea } from "@/lib/location/nearest";

// Made-up points for the test; no real person's location.
const areas = [
  { id: 1, lat: 6.509, lng: 3.379 }, // Yaba
  { id: 2, lat: 6.428, lng: 3.422 }, // Victoria Island
  { id: 3, lat: 6.601, lng: 3.351 }, // Ikeja
];

describe("nearestArea: suggest an area from where the phone is (on the phone only)", () => {
  it("picks the closest area centre", () => {
    expect(nearestArea({ lat: 6.515, lng: 3.38 }, areas)).toBe(1);
    expect(nearestArea({ lat: 6.43, lng: 3.43 }, areas)).toBe(2);
    expect(nearestArea({ lat: 6.62, lng: 3.34 }, areas)).toBe(3);
  });
  it("returns null with no areas to choose from", () => {
    expect(nearestArea({ lat: 6.5, lng: 3.4 }, [])).toBeNull();
  });
});
