/**
 * A friendly quality check, run on the device before a photo goes in a frame. It never blocks:
 * it only lets people know when a photo is likely to look blurry, dark or pixelated.
 */
export type PhotoIssue = "blurry" | "dark" | "small";

/** Short side below this looks pixelated on big screens (the server's hard minimum is 300). */
export const SMALL_SIDE = 600;
const DARK_MEAN = 55; // average brightness out of 255
const BLUR_VARIANCE = 60; // how much edge detail there is (variance of the Laplacian)

/** Brightness (0–255) of each pixel of an RGBA image. */
export function toGray(rgba: Uint8ClampedArray): Float32Array {
  const g = new Float32Array(rgba.length / 4);
  for (let i = 0; i < g.length; i++)
    g[i] = 0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!;
  return g;
}

/** Judge a photo from a small greyscale copy (about 200–300px) plus its original size. */
export function assessPhoto({
  gray,
  width,
  height,
  originalWidth,
  originalHeight,
}: {
  gray: Float32Array;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}): PhotoIssue[] {
  const issues: PhotoIssue[] = [];
  let sum = 0;
  for (const v of gray) sum += v;
  const mean = sum / gray.length;

  // Sharp photos have strong, quick changes in brightness; out-of-focus ones don't.
  let n = 0,
    s = 0,
    s2 = 0;
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = gray[i - 1]! + gray[i + 1]! + gray[i - width]! + gray[i + width]! - 4 * gray[i]!;
      s += lap;
      s2 += lap * lap;
      n++;
    }
  const variance = n ? s2 / n - (s / n) ** 2 : 0;

  // A very dark photo also has little visible detail; call it dark rather than blurry.
  if (mean < DARK_MEAN) issues.push("dark");
  else if (variance < BLUR_VARIANCE) issues.push("blurry");
  if (Math.min(originalWidth, originalHeight) < SMALL_SIDE) issues.push("small");
  return issues;
}
