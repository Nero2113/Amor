import { afterEach, describe, expect, it } from "vitest";
import { THEME_KEY, THEME_SCRIPT, readTheme } from "@/components/ui/theme";

const run = () => new Function(THEME_SCRIPT)();
afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("appearance on a new device", () => {
  it("matches the phone when nothing is saved", () => {
    expect(readTheme()).toBe("system");
    run();
    expect(document.documentElement.dataset.theme).toBe("system");
  });
  it("keeps a member's own choice", () => {
    for (const t of ["light", "dark", "system"]) {
      localStorage.setItem(THEME_KEY, t);
      expect(readTheme()).toBe(t);
      run();
      expect(document.documentElement.dataset.theme).toBe(t);
    }
  });
  it("treats anything unknown as matching the phone", () => {
    localStorage.setItem(THEME_KEY, "purple");
    expect(readTheme()).toBe("system");
  });
});

import { STYLE_KEY, readStyle } from "@/components/ui/theme";

describe("style (Playful or Night lounge)", () => {
  it("is Playful when nothing is saved", () => {
    expect(readStyle()).toBe("playful");
    run();
    expect(document.documentElement.dataset.style).toBe("playful");
  });
  it("keeps Night lounge once picked, before the first paint", () => {
    localStorage.setItem(STYLE_KEY, "lounge");
    expect(readStyle()).toBe("lounge");
    run();
    expect(document.documentElement.dataset.style).toBe("lounge");
  });
  it("treats anything unknown as Playful", () => {
    localStorage.setItem(STYLE_KEY, "neon");
    expect(readStyle()).toBe("playful");
  });
});
