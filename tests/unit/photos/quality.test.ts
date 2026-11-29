import { describe, expect, it } from "vitest";
import { assessPhoto, toGray } from "@/lib/photos/quality";

const W = 200,
  H = 250;
/** A made-up scene with sharp edges: stripes and a bright "sun" on a mid-tone sky. */
function scene(brightness = 1) {
  const rgba = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const stripe = y > 170 && x % 8 < 3;
      const sun = (x - 100) ** 2 + (y - 130) ** 2 < 40 ** 2;
      const v = stripe ? 30 : sun ? 240 : 120 + (y / H) * 80;
      rgba[i] = v * brightness;
      rgba[i + 1] = v * 0.8 * brightness;
      rgba[i + 2] = v * 0.6 * brightness;
      rgba[i + 3] = 255;
    }
  return rgba;
}
/** Box-blur a greyscale image several times (like an out-of-focus photo). */
function blur(g: Float32Array, passes = 6) {
  let a = g;
  for (let p = 0; p < passes; p++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let s = 0,
          n = 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx,
              yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < W && yy < H) {
              s += a[yy * W + xx]!;
              n++;
            }
          }
        b[y * W + x] = s / n;
      }
    a = b;
  }
  return a;
}
const big = { originalWidth: 1600, originalHeight: 2000 };

describe("assessPhoto: a friendly heads-up for photos that won't look good", () => {
  it("a clear, well-lit photo of a good size has no issues", () => {
    expect(assessPhoto({ gray: toGray(scene()), width: W, height: H, ...big })).toEqual([]);
  });
  it("an out-of-focus photo is flagged as blurry", () => {
    expect(assessPhoto({ gray: blur(toGray(scene())), width: W, height: H, ...big })).toEqual([
      "blurry",
    ]);
  });
  it("a very dark photo is flagged as dark", () => {
    expect(assessPhoto({ gray: toGray(scene(0.2)), width: W, height: H, ...big })).toContain(
      "dark",
    );
  });
  it("a photo under 600px on its short side is flagged as small", () => {
    expect(
      assessPhoto({
        gray: toGray(scene()),
        width: W,
        height: H,
        originalWidth: 500,
        originalHeight: 700,
      }),
    ).toEqual(["small"]);
  });
});
