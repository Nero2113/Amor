import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Reads the real colour tokens from globals.css and checks every text/background
 * pairing the design uses against WCAG 2.1 AA:
 *   4.5:1 for normal text, 3:1 for large text and for borders / focus rings.
 */
const APP = path.resolve(__dirname, "../../../src/app");
// tokens.css is generated from design/amor.fig (pnpm design:tokens); semantic tokens alias primitives.
const tokensCss = readFileSync(path.join(APP, "tokens.css"), "utf8");
const raw: Record<string, string> = Object.fromEntries(
  [...tokensCss.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
);
const resolve = (value: string, depth = 0): string => {
  const alias = value.match(/^var\(--([a-z0-9-]+)\)$/);
  if (!alias) return value;
  if (depth > 5 || !raw[alias[1]!]) throw new Error(`Unresolvable token ${value}`);
  return resolve(raw[alias[1]!]!, depth + 1);
};
const tokens: Record<string, string> = Object.fromEntries(
  Object.entries(raw).map(([k, val]) => [k, resolve(val)]),
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
const token = (name: string) => {
  const value = tokens[name];
  if (!value) throw new Error(`Missing token --${name} in tokens.css`);
  return value;
};

const TEXT_PAIRS: [fg: string, bg: string][] = [
  ["color-text-primary", "color-bg-app"],
  ["color-text-primary", "color-bg-surface"],
  ["color-text-secondary", "color-bg-app"],
  ["color-text-secondary", "color-bg-surface"],
  ["color-text-brand", "color-bg-surface"],
  ["color-text-brand", "color-bg-app"],
  ["color-text-on-brand", "color-bg-brand"],
  ["color-text-on-brand", "color-bg-brand-strong"],
  ["color-text-accent-on-brand", "color-bg-brand"],
  ["color-text-accent-on-brand", "color-bg-brand-strong"],
  ["color-text-on-accent", "color-bg-accent"],
  ["color-text-on-accent", "color-bg-highlight"],
  ["color-text-on-accent", "color-bg-accent-soft"],
  ["color-text-danger", "color-bg-surface"],
  ["color-text-danger", "color-bg-danger-soft"],
];
const NON_TEXT_PAIRS: [fg: string, bg: string][] = [
  ["color-border-default", "color-bg-surface"],
  ["color-border-strong", "color-bg-surface"],
  ["color-border-focus", "color-bg-surface"],
  ["color-border-focus", "color-bg-app"],
  ["color-border-danger", "color-bg-surface"],
];

describe("Lagos Sunset colour tokens", () => {
  it("has a single source: globals.css does not hand-define colour tokens", () => {
    const globals = readFileSync(path.join(APP, "globals.css"), "utf8");
    expect(globals).toContain('@import "./tokens.css"');
    expect(globals.match(/--color-(bg|text|border)-[a-z-]+:\s*#/g) ?? []).toEqual([]);
  });

  it("defines the brand colours exactly as approved", () => {
    expect(token("color-bg-brand").toUpperCase()).toBe("#6B1D2F");
    expect(token("color-bg-accent").toUpperCase()).toBe("#FF6B4A");
    expect(token("color-bg-highlight").toUpperCase()).toBe("#FFB547");
    expect(token("color-bg-app").toUpperCase()).toBe("#FFEDE4");
    expect(token("color-text-primary").toUpperCase()).toBe("#2E0A14");
  });

  it.each(TEXT_PAIRS)("%s on %s passes AA for text (4.5:1)", (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT_PAIRS)("%s on %s passes AA for borders and focus (3:1)", (fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(3);
  });
});
