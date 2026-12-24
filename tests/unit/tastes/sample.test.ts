import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLE_TASTES } from "@/lib/tastes/sample";

describe("the preview pages' list", () => {
  it("is the same list the database has (ids, labels, emoji, side, order)", () => {
    const sql = readFileSync("supabase/migrations/20261221000003_fresh_tastes.sql", "utf8");
    const rows = [
      ...sql.matchAll(
        /\('([a-z0-9-]+)', '((?:[^']|'')+)', '([^']+)', (\d+), '(love|hate|both)'\)/g,
      ),
    ].map(([, id, label, emoji, , side]) => ({
      id,
      label: label!.replace(/''/g, "'"),
      emoji,
      side,
    }));
    expect(rows.length).toBeGreaterThanOrEqual(70);
    expect(SAMPLE_TASTES).toEqual(rows);
  });
});
