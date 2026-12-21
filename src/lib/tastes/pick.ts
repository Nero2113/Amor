import type { Taste } from "./data";

export type Picks = { loves: string[]; hates: string[] };
export const MAX_PICKS = 5;
export const MIN_LOVES = 3;

/** Tap a sticker: on or off. Picking it in one list takes it out of the other; a 6th pick in a
 *  list is refused (the same state comes back). */
export function togglePick(state: Picks, kind: "love" | "hate", id: string): Picks {
  const key = kind === "love" ? "loves" : "hates";
  const other = kind === "love" ? "hates" : "loves";
  if (state[key].includes(id)) return { ...state, [key]: state[key].filter((x) => x !== id) };
  if (state[key].length >= MAX_PICKS) return state;
  return {
    ...state,
    [key]: [...state[key], id],
    [other]: state[other].filter((x) => x !== id),
  } as Picks;
}

/** The stickers a list offers: its own side first, then "either" ones, plus anything you already
 *  picked there. */
export function offeredFor<T extends Pick<Taste, "id" | "side">>(
  tastes: T[],
  kind: "love" | "hate",
  mine: string[] = [],
): T[] {
  const other = kind === "love" ? "hate" : "love";
  const offered = tastes.filter((t) => t.side !== other || mine.includes(t.id));
  return [...offered.filter((t) => t.side === kind), ...offered.filter((t) => t.side !== kind)];
}
