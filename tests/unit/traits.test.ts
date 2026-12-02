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
