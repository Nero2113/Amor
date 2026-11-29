// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processPhoto, PhotoError } from "@/lib/photos/process";

/** A made-up camera photo: a gradient (never a real person) carrying GPS and camera EXIF. */
async function cameraJpeg(width = 3000, height = 2000, orientation = 1) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g"><stop offset="0" stop-color="#FF6B4A"/><stop offset="1" stop-color="#6B1D2F"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  return sharp(Buffer.from(svg))
    .jpeg({ quality: 90 })
    .withMetadata({ orientation }) // sharp writes the orientation tag this way
    .withExif({
      IFD0: { Make: "PhoneMaker", Model: "Phone 15" },
      IFD3: {
        GPSLatitudeRef: "N",
        GPSLatitude: "6/1 30/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "3/1 22/1 0/1",
      },
    })
    .toBuffer();
}

describe("processPhoto (every uploaded photo goes through this)", () => {
  it("removes location and camera data", async () => {
    const input = await cameraJpeg();
    const inMeta = await sharp(input).metadata();
    expect(inMeta.exif, "fixture really has EXIF").toBeTruthy();
    const out = await processPhoto(input);
    const meta = await sharp(out.data).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(meta.iptc).toBeUndefined();
    expect(out.data.includes(Buffer.from("PhoneMaker"))).toBe(false);
  });

  it("saves a WebP no larger than 1600px on its longest side", async () => {
    const out = await processPhoto(await cameraJpeg(3000, 2000));
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
    expect(out.contentType).toBe("image/webp");
    expect([out.width, out.height]).toEqual([1600, 1067]);
  });

  it("keeps small photos at their own size", async () => {
    const out = await processPhoto(await cameraJpeg(900, 1200));
    expect([out.width, out.height]).toEqual([900, 1200]);
  });

  it("turns sideways phone photos upright before the orientation tag is dropped", async () => {
    const out = await processPhoto(await cameraJpeg(1200, 800, 6)); // 6 = rotate 90° clockwise
    expect([out.width, out.height]).toEqual([800, 1200]);
  });

  it("refuses things that aren't photos, tiny images and huge files", async () => {
    await expect(processPhoto(Buffer.from("not an image"))).rejects.toBeInstanceOf(PhotoError);
    await expect(processPhoto(await cameraJpeg(120, 120))).rejects.toThrow(/too small/i);
    await expect(processPhoto(Buffer.alloc(16 * 1024 * 1024))).rejects.toThrow(/too big/i);
  });
});
