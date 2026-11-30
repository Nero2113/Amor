import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLE_TASTES } from "@/lib/tastes/sample";

describe("the preview pages' list", () => {
  it("is the same list the database has (ids, labels, emoji, order)", () => {
    const sql = readFileSync("supabase/migrations/20261201000001_tastes.sql", "utf8");
    const rows = [...sql.matchAll(/\('([a-z0-9-]+)', '([^']+)', '([^']+)', (\d+)\)/g)].map(
      ([, id, label, emoji]) => ({ id, label, emoji }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(35);
    expect(SAMPLE_TASTES).toEqual(rows);
  });
});
