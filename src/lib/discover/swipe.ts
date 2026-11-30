/** How far a card must travel (share of its width) to count as a swipe. */
const DISTANCE = 0.3;
/** How fast a flick must be (pixels per millisecond) to count even if it's short. */
const SPEED = 0.6;

/**
 * Where a dragged card goes when it's let go: right = like, left = pass, otherwise it springs
 * back. A flick counts only in the direction the card was dragged.
 */
export function swipeDecision({
  dx,
  vx,
  width,
}: {
  dx: number;
  vx: number;
  width: number;
}): "like" | "pass" | "back" {
  const far = Math.abs(dx) > DISTANCE * width;
  const flick = Math.abs(vx) > SPEED && Math.sign(vx) === Math.sign(dx) && dx !== 0;
  if (!far && !flick) return "back";
  return dx > 0 ? "like" : "pass";
}
