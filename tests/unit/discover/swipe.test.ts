import { describe, expect, it } from "vitest";
import { swipeDecision } from "@/lib/discover/swipe";

const width = 320;

describe("swipeDecision: when a dragged card counts as a like or a pass", () => {
  it("past 30% of the card to the right is a like, to the left a pass", () => {
    expect(swipeDecision({ dx: 0.31 * width, vx: 0, width })).toBe("like");
    expect(swipeDecision({ dx: -0.31 * width, vx: 0, width })).toBe("pass");
  });
  it("a short, slow drag springs back", () => {
    expect(swipeDecision({ dx: 0.2 * width, vx: 0.1, width })).toBe("back");
    expect(swipeDecision({ dx: 0, vx: 0, width })).toBe("back");
  });
  it("a quick flick counts even if it's short", () => {
    expect(swipeDecision({ dx: 0.1 * width, vx: 0.8, width })).toBe("like");
    expect(swipeDecision({ dx: -0.1 * width, vx: -0.8, width })).toBe("pass");
  });
  it("a flick against the drag direction doesn't count", () => {
    expect(swipeDecision({ dx: 0.1 * width, vx: -0.8, width })).toBe("back");
  });
});
