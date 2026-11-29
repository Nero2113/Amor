/**
 * A member's chosen crop for a photo: the point to centre on (x, y as fractions of the photo's
 * width and height) and how far to zoom in (1 = the photo just covers the frame, up to 3).
 * Stored with the photo and used everywhere it's shown, whatever the frame's shape.
 */
export type Crop = { x: number; y: number; zoom: number };

/** Until someone chooses, centre a little above the middle, where faces usually are. */
export const DEFAULT_CROP: Crop = { x: 0.5, y: 0.35, zoom: 1 };
export const MAX_ZOOM = 3;
/** The frames people crop in (the polaroids) are 4:5. */
export const FRAME_ASPECT = 4 / 5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Where the photo sits inside a box, in percentages of the box (for CSS width/height/left/top).
 * The photo always covers the box: a focus point near an edge stops at that edge.
 */
export function cropBox({
  crop,
  imageAspect,
  boxAspect,
}: {
  crop: Crop;
  /** Photo width ÷ height. */
  imageAspect: number;
  /** Box width ÷ height. */
  boxAspect: number;
}) {
  const wider = imageAspect > boxAspect;
  const width = (wider ? (100 * imageAspect) / boxAspect : 100) * crop.zoom;
  const height = (wider ? 100 : (100 * boxAspect) / imageAspect) * crop.zoom;
  return {
    width,
    height,
    left: clamp(50 - crop.x * width, 100 - width, 0),
    top: clamp(50 - crop.y * height, 100 - height, 0),
  };
}

/** Check a crop sent by the app. Missing values mean "the default"; anything odd is refused. */
export function parseCrop(input: { x?: unknown; y?: unknown; zoom?: unknown }): Crop | null {
  if (input.x == null && input.y == null && input.zoom == null) return DEFAULT_CROP;
  const x = Number(input.x),
    y = Number(input.y),
    zoom = Number(input.zoom);
  if (![x, y, zoom].every(Number.isFinite)) return null;
  if (x < 0 || x > 1 || y < 0 || y > 1 || zoom < 1 || zoom > MAX_ZOOM) return null;
  return { x, y, zoom };
}
