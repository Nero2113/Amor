import { describe, expect, it } from "vitest";
import { cropBox, DEFAULT_CROP, parseCrop } from "@/lib/photos/crop";

describe("cropBox: where a photo sits inside a frame for a chosen crop", () => {
  it("a wide photo at zoom 1 fills the frame's height and is centred on the focus point", () => {
    // 16:9 photo in a 4:5 frame: the photo is 2.22× the frame's width.
    const b = cropBox({ crop: { x: 0.5, y: 0.5, zoom: 1 }, imageAspect: 16 / 9, boxAspect: 4 / 5 });
    expect(b.height).toBeCloseTo(100);
    expect(b.width).toBeCloseTo(222.22, 1);
    expect(b.left).toBeCloseTo(-61.11, 1); // centred
    expect(b.top).toBeCloseTo(0);
  });

  it("the photo never leaves a gap: focus points near the edge stop at the edge", () => {
    const left = cropBox({
      crop: { x: 0, y: 0.5, zoom: 1 },
      imageAspect: 16 / 9,
      boxAspect: 4 / 5,
    });
    expect(left.left).toBeCloseTo(0);
    const right = cropBox({
      crop: { x: 1, y: 0.5, zoom: 1 },
      imageAspect: 16 / 9,
      boxAspect: 4 / 5,
    });
    expect(right.left + right.width).toBeCloseTo(100);
  });

  it("zooming in makes the photo bigger around the focus point", () => {
    const b = cropBox({
      crop: { x: 0.25, y: 0.25, zoom: 2 },
      imageAspect: 4 / 5,
      boxAspect: 4 / 5,
    });
    expect(b.width).toBeCloseTo(200);
    expect(b.height).toBeCloseTo(200);
    expect(b.left).toBeCloseTo(0); // 50 − 0.25×200 = 0
    expect(b.top).toBeCloseTo(0);
  });

  it("the same crop works in differently shaped frames (square, tall card)", () => {
    for (const boxAspect of [1, 3 / 4, 4 / 5]) {
      const b = cropBox({ crop: DEFAULT_CROP, imageAspect: 3 / 2, boxAspect });
      expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(100 - 1e-9);
      expect(b.left).toBeLessThanOrEqual(0);
      expect(b.left + b.width).toBeGreaterThanOrEqual(100 - 1e-9);
      expect(b.top).toBeLessThanOrEqual(0);
      expect(b.top + b.height).toBeGreaterThanOrEqual(100 - 1e-9);
    }
  });
});

describe("parseCrop: crops sent by the app are checked", () => {
  it("accepts a sensible crop", () => {
    expect(parseCrop({ x: "0.3", y: "0.6", zoom: "1.5" })).toEqual({ x: 0.3, y: 0.6, zoom: 1.5 });
  });
  it("uses the default when nothing is sent", () => {
    expect(parseCrop({})).toEqual(DEFAULT_CROP);
  });
  it("rejects out-of-range or junk values", () => {
    expect(parseCrop({ x: "1.2", y: "0.5", zoom: "1" })).toBeNull();
    expect(parseCrop({ x: "0.5", y: "-0.1", zoom: "1" })).toBeNull();
    expect(parseCrop({ x: "0.5", y: "0.5", zoom: "4" })).toBeNull();
    expect(parseCrop({ x: "abc", y: "0.5", zoom: "1" })).toBeNull();
    expect(parseCrop({ x: "NaN", y: "0.5", zoom: "1" })).toBeNull();
  });
});
