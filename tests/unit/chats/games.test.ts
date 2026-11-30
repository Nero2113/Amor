import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { gameFor, isQuiet } from "@/lib/chats/games";

const GAMES = app.chats.games.prompts;
const now = new Date("2026-12-04T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const H = 60 * 60 * 1000;

describe("isQuiet", () => {
  it("is not quiet before 24 hours", () => expect(isQuiet(ago(24 * H - 60_000), now)).toBe(false));
  it("is quiet at 24 hours", () => expect(isQuiet(ago(24 * H), now)).toBe(true));
  it("needs at least one message", () => expect(isQuiet(null, now)).toBe(false));
});

describe("gameFor", () => {
  const id = "00000000-0000-4000-8000-0000000000aa";
  it("has the prompts from the content drafts (no Friday themes)", () => {
    expect(GAMES).toContain("Party jollof vs home jollof?");
    expect(GAMES).toContain("Two truths and a lie: take turns.");
    expect(GAMES.join(" ")).not.toMatch(/Friday/);
    expect(GAMES.length).toBe(14);
  });
  it("is the same all day for a chat", () =>
    expect(gameFor(id, "2026-12-04")).toBe(gameFor(id, "2026-12-04")));
  it("always comes from the list", () => {
    for (let d = 1; d <= 28; d++)
      expect(GAMES).toContain(gameFor(id, `2026-12-${String(d).padStart(2, "0")}`));
  });
  it("changes from day to day", () => {
    const week = new Set(Array.from({ length: 7 }, (_, d) => gameFor(id, `2026-12-0${d + 1}`)));
    expect(week.size).toBeGreaterThan(1);
  });
  it('"Another one" gives the next prompt', () => {
    expect(gameFor(id, "2026-12-04", 1)).not.toBe(gameFor(id, "2026-12-04"));
    expect(gameFor(id, "2026-12-04", GAMES.length)).toBe(gameFor(id, "2026-12-04"));
  });
});
