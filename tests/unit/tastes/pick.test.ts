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

describe("which stickers each list shows", () => {
  it("loves show love and either items; can't-stands show hate and either items", async () => {
    const { offeredFor } = await import("@/lib/tastes/pick");
    const list = [
      { id: "jollof", label: "Jollof", emoji: "🍛", side: "love" as const },
      { id: "ghosting", label: "Ghosting", emoji: "👻", side: "hate" as const },
      { id: "late-nights", label: "Late nights", emoji: "🌙", side: "both" as const },
    ];
    expect(offeredFor(list, "love").map((t) => t.id)).toEqual(["jollof", "late-nights"]);
    expect(offeredFor(list, "hate").map((t) => t.id)).toEqual(["ghosting", "late-nights"]);
  });
  it("keeps something you already picked, even if it moved sides", async () => {
    const { offeredFor } = await import("@/lib/tastes/pick");
    const list = [{ id: "smoking", label: "Smoking", emoji: "🚬", side: "hate" as const }];
    expect(offeredFor(list, "love", ["smoking"]).map((t) => t.id)).toEqual(["smoking"]);
  });
});

describe("sticker order", () => {
  it("shows a list's own side first, then the either-way ones", async () => {
    const { offeredFor } = await import("@/lib/tastes/pick");
    const list = [
      { id: "spicy-food", label: "Spicy food", emoji: "🌶️", side: "both" as const },
      { id: "ghosting", label: "Ghosting", emoji: "👻", side: "hate" as const },
      { id: "traffic", label: "Traffic", emoji: "🚦", side: "hate" as const },
    ];
    expect(offeredFor(list, "hate").map((t) => t.id)).toEqual([
      "ghosting",
      "traffic",
      "spicy-food",
    ]);
  });
});
