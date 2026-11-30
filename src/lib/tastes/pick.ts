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
