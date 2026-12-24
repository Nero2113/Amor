// @vitest-environment node
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import app from "@/content/app.json";
import {
  inspectTrailer,
  isIncomingTrailer,
  processPoster,
  PosterError,
  TRAILER_MAX_BYTES,
} from "@/lib/studio/process";

const T = app.studio.media;

/** A made-up poster: a gradient (never a real person) carrying GPS EXIF. */
async function photo(width: number, height: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#FF6B4A"/></svg>`;
  return sharp(Buffer.from(svg))
    .jpeg()
    .withExif({
      IFD0: { Make: "PhoneMaker" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "6/1 30/1 0/1" },
    })
    .toBuffer();
}

describe("event posters", () => {
  it("are cropped to 4:5, at most 1080×1350, WebP, with no location data", async () => {
    const out = await processPoster(await photo(3000, 2000));
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width! / meta.height!).toBeCloseTo(0.8, 2);
    expect(meta.width).toBeLessThanOrEqual(1080);
    expect(meta.exif).toBeUndefined();
    expect(out.data.includes(Buffer.from("PhoneMaker"))).toBe(false);
  });
  it("refuses files over 10 MB and things that aren't photos", async () => {
    await expect(processPoster(Buffer.alloc(10 * 1024 * 1024 + 1))).rejects.toThrow(T.posterTooBig);
    await expect(processPoster(Buffer.from("not a photo"))).rejects.toBeInstanceOf(PosterError);
  });
});

describe("event trailers", () => {
  const clip = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/video/${n}`));
  it("can be up to 30 seconds (a 17-second clip is fine)", () => {
    expect(inspectTrailer(clip("long.mp4")).seconds).toBeCloseTo(17, 0);
  });
  it("can be up to 40 MB", () => {
    expect(TRAILER_MAX_BYTES).toBe(40 * 1024 * 1024);
    const big = new Uint8Array(TRAILER_MAX_BYTES + 1);
    expect(() => inspectTrailer(big)).toThrow(T.trailerTooBig);
  });
  it("only picks up uploads from the organiser's own incoming folder", () => {
    const uid = "00000000-0000-0000-0000-000000000001";
    expect(isIncomingTrailer(uid, `${uid}/incoming/4c1e1b2a-1111-4222-8333-944455556666`)).toBe(
      true,
    );
    expect(isIncomingTrailer(uid, `someone/incoming/4c1e1b2a-1111-4222-8333-944455556666`)).toBe(
      false,
    );
    expect(isIncomingTrailer(uid, `${uid}/incoming/../x`)).toBe(false);
  });
});
