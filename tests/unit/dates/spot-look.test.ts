import { describe, expect, it } from "vitest";
import { DOODLES } from "../../../design/doodles.mjs";
import { KIND_DOODLE, SPOT_DOODLES } from "@/components/dates/spot-doodles";
import { lookUpLink, mapsLink } from "@/lib/dates/links";

const KINDS = [
  "cafe",
  "eatery",
  "restaurant",
  "grill",
  "lounge",
  "bar",
  "cinema",
  "gallery",
  "theatre",
  "park",
  "beach",
  "mall",
  "hotel",
];

describe("spot doodles", () => {
  it("every kind of spot has its own doodle", () => {
    for (const k of KINDS) expect(SPOT_DOODLES[KIND_DOODLE[k]!], k).toBeTruthy();
    expect(new Set(KINDS.map((k) => KIND_DOODLE[k])).size).toBe(KINDS.length);
  });
  it("they are Amor's own doodles, drawn the same as the design file", () => {
    for (const [name, path] of Object.entries(SPOT_DOODLES))
      expect(path, name).toBe((DOODLES as Record<string, string>)[name]);
  });
});

describe("finding out more about a spot", () => {
  const spot = { name: "Suya Spot", area: "Lekki Phase 1", lat: 6.447, lng: 3.472 };
  it("looks the place up by name and area only", () => {
    const url = new URL(lookUpLink(spot));
    expect(url.origin + url.pathname).toBe("https://www.google.com/search");
    expect(url.searchParams.get("q")).toBe("Suya Spot Lekki Phase 1 Lagos");
  });
  it("opens the place in a maps app", () => {
    const url = new URL(mapsLink(spot));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("query")).toBe("Suya Spot, Lekki Phase 1, Lagos");
  });
});
