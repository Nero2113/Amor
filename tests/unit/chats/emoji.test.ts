import { describe, expect, it } from "vitest";
import data from "unicode-emoji-json/data-by-group.json";
import { insertAt, rememberEmoji, searchEmoji, supportedGroups } from "@/components/chats/emoji";

const groups = supportedGroups(data);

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
  it("uses the official Unicode list, in its groups", () => {
    expect(groups.map((g) => g.id)).toEqual([
      "smileys_emotion",
      "people_body",
      "animals_nature",
      "food_drink",
      "travel_places",
      "activities",
      "objects",
      "symbols",
      "flags",
    ]);
    const all = groups.flatMap((g) => g.emoji.map((e) => e.char));
    expect(all.length).toBeGreaterThan(1500);
    for (const e of ["😂", "❤️", "🙏", "🍗", "🇳🇬", "🎉"]) expect(all, e).toContain(e);
  });
  it("leaves out emoji too new for many phones (they'd show as empty boxes)", () => {
    const all = groups.flatMap((g) => g.emoji.map((e) => e.char));
    for (const e of ["🫠", "🫶", "🥹", "🫡"]) expect(all, e).not.toContain(e);
  });
  it("finds emoji by name", () => {
    expect(searchEmoji(groups, "red heart").map((e) => e.char)).toContain("❤️");
    expect(searchEmoji(groups, "NIGERIA").map((e) => e.char)).toEqual(["🇳🇬"]);
    expect(searchEmoji(groups, "  ")).toEqual([]);
  });
});
