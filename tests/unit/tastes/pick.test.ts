import { describe, expect, it } from "vitest";
import { togglePick } from "@/lib/tastes/pick";

const none = { loves: [], hates: [] };

describe("picking loves and can't-stands", () => {
  it("toggles a pick on and off", () => {
    const on = togglePick(none, "love", "jollof");
    expect(on).toEqual({ loves: ["jollof"], hates: [] });
    expect(togglePick(on, "love", "jollof")).toEqual(none);
  });

  it("refuses a 6th pick in a list", () => {
    const five = { loves: ["a", "b", "c", "d", "e"], hates: [] };
    expect(togglePick(five, "love", "f")).toBe(five);
    const fiveHates = { loves: [], hates: ["a", "b", "c", "d", "e"] };
    expect(togglePick(fiveHates, "hate", "f")).toBe(fiveHates);
  });

  it("moves a pick from one list to the other (never both)", () => {
    const s = { loves: ["jollof", "suya"], hates: [] };
    expect(togglePick(s, "hate", "jollof")).toEqual({ loves: ["suya"], hates: ["jollof"] });
  });
});
