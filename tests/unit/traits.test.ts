import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import { TRAITS } from "@/lib/traits/lists";

describe("About me / My Type lists", () => {
  it("match the database's lists", () => {
    const sql = readFileSync("supabase/migrations/20261203000002_traits.sql", "utf8");
    for (const [kind, keys] of Object.entries(TRAITS)) {
      const m = sql.match(new RegExp(`when '${kind}' then array\\[([^\\]]+)\\]`));
      expect(m?.[1]?.match(/'([a-z0-9_]+)'/g)?.map((x) => x.replace(/'/g, ""))).toEqual([...keys]);
    }
  });
  it("every choice has a label", () => {
    for (const keys of Object.values(TRAITS))
      for (const k of keys)
        expect(app.traits.labels[k as keyof typeof app.traits.labels]).toBeTruthy();
  });
});

describe("height and age wording", () => {
  it("shows inches as feet and inches", async () => {
    const { feet } = await import("@/lib/traits/lists");
    expect(feet(71)).toBe(`5'11"`);
    expect(feet(54)).toBe(`4'6"`);
    expect(feet(84)).toBe(`7'0"`);
  });
  it("words a range with open ends", async () => {
    const { rangeText } = await import("@/lib/traits/lists");
    const T = app.traits;
    expect(rangeText("age", 25, 32)).toBe(T.ageRange.replace("{from}", "25").replace("{to}", "32"));
    expect(rangeText("age", 25)).toBe(T.ageFromOnly.replace("{from}", "25"));
    expect(rangeText("age", undefined, 32)).toBe(T.ageToOnly.replace("{to}", "32"));
    expect(rangeText("age")).toBe(T.anyAge);
    expect(rangeText("height", 69)).toBe(T.heightFromOnly.replace("{from}", `5'9"`));
  });
  it("the slider limits match the database's checks", async () => {
    const { LIMITS } = await import("@/lib/traits/lists");
    const sql = readFileSync("supabase/migrations/20261221000001_height_age_type.sql", "utf8");
    expect(sql).toContain(`height_in between ${LIMITS.height.min} and ${LIMITS.height.max}`);
    expect(LIMITS.age.min).toBe(18);
  });
});
