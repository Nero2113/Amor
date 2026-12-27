import { describe, expect, it } from "vitest";
import { cleanLabel, labelProblem, ownCount, searchTastes } from "@/lib/tastes/custom";

const t = (id: string, label: string, official = true) => ({
  id,
  label,
  emoji: "✨",
  side: "both" as const,
  official,
});

describe("your own love or can't-stand", () => {
  it("tidies spaces", () => expect(cleanLabel("  Boli   and  fish ")).toBe("Boli and fish"));
  it("accepts ordinary things", () => {
    for (const ok of ["Boli", "Ludo", "Rock & roll", "Mama's food", "Àmàlà", "90s R&B", "Chess!"])
      expect(labelProblem(ok)).toBeNull();
  });
  it("refuses too short and too long", () => {
    expect(labelProblem("a")).toBe("short");
    expect(labelProblem("This is far too long for a sticker")).toBe("long");
  });
  it("refuses contact details", () => {
    for (const bad of ["dm me @ada", "Call 08031234567", "my site.com", "whatsapp me", "www.x"])
      expect(labelProblem(bad)).toBe("contact");
  });
  it("refuses odd characters", () => expect(labelProblem("<b>hi</b>")).toBe("chars"));
  it("refuses blocked words, as words", () => {
    for (const bad of ["Ashawo", "Hook ups", "sugar daddy", "SEX"])
      expect(labelProblem(bad)).toBe("blocked");
    expect(labelProblem("Sussex")).toBeNull(); // only whole words
    expect(labelProblem("Classy")).toBeNull();
  });
});

describe("searching the list", () => {
  const list = [t("jollof", "Jollof"), t("amala", "Àmàlà"), t("suya", "Suya")];
  it("matches any part, any case, without accents", () => {
    expect(searchTastes(list, "JOL").map((x) => x.id)).toEqual(["jollof"]);
    expect(searchTastes(list, "amala").map((x) => x.id)).toEqual(["amala"]);
  });
  it("shows everything for an empty search", () =>
    expect(searchTastes(list, "  ")).toHaveLength(3));
});

describe("counting your own in a list", () => {
  it("counts only members' items", () => {
    const list = [t("jollof", "Jollof"), t("c-1", "Boli", false), t("c-2", "Ludo", false)];
    expect(ownCount(["jollof", "c-1", "c-2"], list)).toBe(2);
  });
});
