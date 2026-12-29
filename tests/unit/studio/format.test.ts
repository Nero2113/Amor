import { describe, expect, it } from "vitest";
import { agesLabel, capacityLabel, priceLabel } from "@/lib/events/format";

describe("event details as members read them", () => {
  it("price", () => {
    expect(priceLabel(null)).toBeNull();
    expect(priceLabel(0)).toBe("Free");
    expect(priceLabel(5000)).toBe("₦5,000");
  });
  it("ages", () => {
    expect(agesLabel(null, null)).toBeNull();
    expect(agesLabel(21, 35)).toBe("Ages 21–35");
    expect(agesLabel(25, null)).toBe("Ages 25+");
    expect(agesLabel(null, 30)).toBe("Up to 30");
  });
  it("places", () => {
    expect(capacityLabel(null)).toBeNull();
    expect(capacityLabel(60)).toBe("60 places");
  });
});
