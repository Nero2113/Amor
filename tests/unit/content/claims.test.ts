import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import site from "@/content/site.json";

// NIN verification isn't switched on yet (it needs Dojah), so nothing may promise it as a fact. Copy for when it
// is on lives under keys named "verification" (the onboarding step, the badge) and is exempt.
const CLAIMS = [
  /nin[- ]verified/i,
  /passed a nin check/i,
  /verified (id|name|date of birth|members|guests|person)/i,
  /from your verified/i,
  /comes from your id/i,
  /everyone on amor (is|has)/i,
  /nin \+ live selfie for everyone/i,
  /bans are tied to your verified nin/i,
];

function strings(o: unknown, path: string[] = []): [string, string][] {
  if (typeof o === "string") return [[path.join("."), o]];
  if (Array.isArray(o)) return o.flatMap((v, i) => strings(v, [...path, String(i)]));
  if (o && typeof o === "object")
    return Object.entries(o).flatMap(([k, v]) =>
      k === "verification" ? [] : strings(v, [...path, k]),
    );
  return [];
}
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? tsxFiles(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

describe("no verification claims while verification is off", () => {
  it("site and app copy", () => {
    const hits = [...strings(site, ["site"]), ...strings(app, ["app"])].filter(([, s]) =>
      CLAIMS.some((c) => c.test(s)),
    );
    expect(hits).toEqual([]);
  });
  it("text written straight into components", () => {
    const hits = tsxFiles("src").filter((f) => CLAIMS.some((c) => c.test(readFileSync(f, "utf8"))));
    expect(hits).toEqual([]);
  });
});
