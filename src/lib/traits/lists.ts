/** The About me / My Type choices (keys match the database's trait_list). */
export const TRAITS = {
  height: ["h_under160", "h160_170", "h170_180", "h180_190", "h190_plus"],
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
export type AboutMe = { height?: string; build?: string; style?: string; personality: string[] };
export type MyType = {
  heights: string[];
  builds: string[];
  styles: string[];
  personalities: string[];
  loves: string[];
};
export const EMPTY_TYPE: MyType = {
  heights: [],
  builds: [],
  styles: [],
  personalities: [],
  loves: [],
};
