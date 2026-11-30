import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAMPLE_VALUES } from "@/lib/values/sample";

describe("the preview's values questions", () => {
  it("are the database's questions and answers, in order", () => {
    const sql = readFileSync("supabase/migrations/20261203000001_values.sql", "utf8");
    const questions = [...sql.matchAll(/\((\d), '([a-z]+)', \d, '((?:[^']|'')+)', \d+\)/g)].map(
      ([, id, , text]) => ({
        id: Number(id),
        text: text!.replace(/''/g, "'"),
      }),
    );
    const optionRows = sql.slice(
      sql.indexOf("insert into public.values_options"),
      sql.indexOf("insert into public.values_fit"),
    );
    const options = [...optionRows.matchAll(/\((\d), '([A-E])', '((?:[^']|'')+)', \d\)/g)].map(
      ([, q, key, label]) => ({
        q: Number(q),
        key,
        label: label!.replace(/''/g, "'"),
      }),
    );
    expect(questions).toHaveLength(5);
    expect(options.map((o) => o.q)).toEqual([
      1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5,
    ]);
    expect(SAMPLE_VALUES).toEqual(
      questions.map((q) => ({
        id: q.id,
        text: q.text,
        options: options.filter((o) => o.q === q.id).map(({ key, label }) => ({ key, label })),
      })),
    );
  });
});
