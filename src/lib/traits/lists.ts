import app from "@/content/app.json";

/** The About me / My Type choices (keys match the database's trait_list). */
export const TRAITS = {
  build: ["slim", "athletic", "average", "curvy", "big"],
  style: ["corporate", "casual", "afro_native", "streetwear", "faith_fine"],
  personality: [
    "calm",
    "outgoing",
    "ambitious",
    "funny",
    "romantic",
    "homebody",
    "adventurous",
    "intellectual",
    "spiritual",
    "family",
  ],
} as const;
export type TraitKind = keyof typeof TRAITS;
export type AboutMe = { heightIn?: number; build?: string; style?: string; personality: string[] };
export type MyType = {
  heightMin?: number;
  heightMax?: number;
  ageMin?: number;
  ageMax?: number;
  builds: string[];
  styles: string[];
  personalities: string[];
  loves: string[];
};
export const EMPTY_TYPE: MyType = {
  builds: [],
  styles: [],
  personalities: [],
  loves: [],
};

/** Slider limits (the database checks the same): heights in inches, 4'6" to 7'0"; ages 18 up,
 *  with the top of the age slider meaning "and older". */
export const LIMITS = { height: { min: 54, max: 84 }, age: { min: 18, max: 60 } } as const;

/** 71 → 5'11" */
export const feet = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;

/** "25–32", "25+", "Up to 32", "Any age" (and the same for heights, in feet). */
export function rangeText(kind: "age" | "height", from?: number, to?: number): string {
  const T = app.traits;
  const show = (n: number) => (kind === "age" ? String(n) : feet(n));
  const [both, fromOnly, toOnly, any] =
    kind === "age"
      ? [T.ageRange, T.ageFromOnly, T.ageToOnly, T.anyAge]
      : [T.heightRange, T.heightFromOnly, T.heightToOnly, T.anyHeight];
  if (from !== undefined && to !== undefined)
    return both.replace("{from}", show(from)).replace("{to}", show(to));
  if (from !== undefined) return fromOnly.replace("{from}", show(from));
  if (to !== undefined) return toOnly.replace("{to}", show(to));
  return any;
}
