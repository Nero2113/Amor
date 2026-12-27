import type { Taste } from "./data";

/** Members' own loves and can't-stands. The database (custom_taste_problem) has the real rule;
 *  this mirrors it so people see what's wrong as they type. Keep the two in step. */
export type LabelProblem = "short" | "long" | "contact" | "chars" | "blocked";
export const MAX_OWN_PER_LIST = 2;
export const MAX_LABEL = 24;

const BLOCKED = [
  "sex",
  "sexy",
  "porn",
  "nude",
  "nudes",
  "naked",
  "fuck\\w*",
  "shit",
  "bitch\\w*",
  "pussy",
  "dick",
  "cock",
  "boobs?",
  "ass",
  "asshole",
  "cunt",
  "whore",
  "slut",
  "ashawo",
  "olosho",
  "runs girl",
  "hook ?ups?",
  "escort",
  "sugar (daddy|mummy|mommy)",
  "nigg\\w*",
  "fag\\w*",
  "retard\\w*",
  "rape",
  "kill",
  "weed",
  "cocaine",
  "coke",
  "codeine",
  "tramadol",
  "yahoo boys?",
  "g ?boys?",
  "scam\\w*",
  "onlyfans",
  "18\\+",
  "xxx",
  "bbc",
  "threesome",
  "kinky",
  "horny",
  "blowjob",
  "one night stand",
];
// Postgres \m...\M (word edges) as lookarounds; "18+" ends on a non-letter, so a plain edge.
const BLOCKED_RE = new RegExp(`(?<![\\p{L}\\p{N}])(${BLOCKED.join("|")})(?![\\p{L}\\p{N}])`, "iu");
const CONTACT_RE =
  /(@|https?|www\.|\.(com|ng|net|org|io|me)(?![\p{L}\p{N}])|whats ?app|telegram|snapchat|instagram|onlyfans)/iu;
const ALLOWED_RE = /^[\p{L}\p{N} '&.,!-]+$/u;

export function cleanLabel(raw: string) {
  return raw.trim().replace(/\s+/g, " ");
}

export function labelProblem(label: string): LabelProblem | null {
  const l = cleanLabel(label);
  if ([...l].length < 2) return "short";
  if ([...l].length > MAX_LABEL) return "long";
  if (CONTACT_RE.test(l) || /\d{7,}/.test(l.replace(/\D/g, ""))) return "contact";
  if (!ALLOWED_RE.test(l)) return "chars";
  if (BLOCKED_RE.test(l.toLowerCase())) return "blocked";
  return null;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The stickers whose name contains the search (any case, accents ignored). */
export function searchTastes<T extends Pick<Taste, "label">>(tastes: T[], q: string): T[] {
  const needle = fold(q.trim());
  return needle ? tastes.filter((t) => fold(t.label).includes(needle)) : tastes;
}

/** How many of a list's picks are members' own items. */
export function ownCount(ids: string[], tastes: Pick<Taste, "id" | "official">[]) {
  return tastes.filter((t) => t.official === false && ids.includes(t.id)).length;
}
