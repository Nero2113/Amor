import { describe, expect, it } from "vitest";
import { REPLY_AT, swipeOffset, swipeIntent } from "@/components/chats/swipe";

describe("swipe to reply", () => {
  it("follows the finger to the right, then gets stiff, and never goes left", () => {
    expect(swipeOffset(-40)).toBe(0);
    expect(swipeOffset(30)).toBe(30);
    expect(swipeOffset(REPLY_AT)).toBe(REPLY_AT);
    expect(swipeOffset(200)).toBeLessThanOrEqual(80);
    expect(swipeOffset(200)).toBeGreaterThan(REPLY_AT);
  });

  it("a mostly sideways drag is a swipe; a mostly up-and-down one is a scroll", () => {
    expect(swipeIntent(4, 3)).toBe("undecided");
    expect(swipeIntent(14, 4)).toBe("swipe");
    expect(swipeIntent(4, 14)).toBe("scroll");
    expect(swipeIntent(-14, 2)).toBe("scroll");
  });
});
