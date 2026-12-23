import { describe, expect, it } from "vitest";
import { EMOJI_GROUPS, insertAt, rememberEmoji } from "@/components/chats/emoji";

describe("emoji in chats", () => {
  it("goes where the cursor is, replacing any selected text", () => {
    expect(insertAt("Hello there", 5, 5, "👋")).toEqual({ text: "Hello👋 there", caret: 7 });
    expect(insertAt("I am sad", 5, 8, "😂")).toEqual({ text: "I am 😂", caret: 7 });
    expect(insertAt("", 0, 0, "❤️")).toEqual({ text: "❤️", caret: 2 });
  });
  it("remembers the last 24 used, newest first, without repeats", () => {
    expect(rememberEmoji(["😂", "❤️"], "❤️")).toEqual(["❤️", "😂"]);
    const many = Array.from({ length: 24 }, (_, i) => String(i));
    expect(rememberEmoji(many, "🔥")).toHaveLength(24);
    expect(rememberEmoji(many, "🔥")[0]).toBe("🔥");
  });
  it("has the groups people expect, with no duplicates inside a group", () => {
    expect(EMOJI_GROUPS.map((g) => g.id)).toEqual([
      "smileys",
      "love",
      "hands",
      "food",
      "party",
      "nature",
    ]);
    for (const g of EMOJI_GROUPS) expect(new Set(g.emoji).size).toBe(g.emoji.length);
  });
});
