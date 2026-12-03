import { describe, expect, it } from "vitest";
import { isDateNight, nightTheme, themePrompt } from "@/lib/dates/night";
import app from "@/content/app.json";

const at = (lagos: string) => new Date(`${lagos}+01:00`);

describe("date night", () => {
  it("is Friday 7–11pm in Lagos", () => {
    expect(isDateNight(at("2026-12-11T18:59:00"))).toBe(false);
    expect(isDateNight(at("2026-12-11T19:00:00"))).toBe(true);
    expect(isDateNight(at("2026-12-11T22:59:00"))).toBe(true);
    expect(isDateNight(at("2026-12-11T23:00:00"))).toBe(false);
    expect(isDateNight(at("2026-12-12T20:00:00"))).toBe(false);
  });
  it("rotates the theme weekly: three Fridays, three themes, then again", () => {
    const fridays = ["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25"].map((d) =>
      nightTheme(at(`${d}T20:00:00`)),
    );
    expect(new Set(fridays.slice(0, 3)).size).toBe(3);
    expect(fridays[3]).toBe(fridays[0]);
  });
  it("gives a stable prompt for a chat and night, from that theme's list", () => {
    const theme = nightTheme(at("2026-12-11T20:00:00"));
    const prompts = app.dates.night.themes[theme].prompts;
    const a = themePrompt(theme, "match-1", "2026-12-11", 0);
    expect(themePrompt(theme, "match-1", "2026-12-11", 0)).toBe(a);
    expect(prompts).toContain(a);
    expect(themePrompt(theme, "match-1", "2026-12-11", 1)).not.toBe(a);
  });
});
