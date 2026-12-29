/** How far (px) a message must be dragged right to start a reply. */
export const REPLY_AT = 56;
const MAX = 80;

/** Where the bubble sits for a drag of `dx`: follows the finger, stiffens past REPLY_AT, never goes left. */
export function swipeOffset(dx: number): number {
  if (dx <= 0) return 0;
  if (dx <= REPLY_AT) return dx;
  return Math.min(MAX, REPLY_AT + (dx - REPLY_AT) * 0.3);
}

/** Decide early whether a drag is a sideways swipe (rightwards) or a scroll. */
export function swipeIntent(dx: number, dy: number): "undecided" | "swipe" | "scroll" {
  if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return "undecided";
  return dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.5 ? "swipe" : "scroll";
}
