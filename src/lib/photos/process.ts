import "server-only";
import sharp from "sharp";

/** A photo we refuse, with a message people can act on. */
export class PhotoError extends Error {}

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 1600;
const MIN_SIDE = 300;

/**
 * Every uploaded photo goes through here on the server, whatever the phone did first:
 * turned upright, shrunk to at most 1600px, re-saved as WebP with ALL metadata removed
 * (location, camera, time), so nothing in the file can reveal where someone lives.
 */
export async function processPhoto(input: Buffer) {
  if (input.byteLength > MAX_UPLOAD_BYTES)
    throw new PhotoError("That photo is too big. Try one under 15 MB.");
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(input, { limitInputPixels: 60_000_000 }).metadata();
  } catch {
    throw new PhotoError("That file isn't a photo we can use. Try a JPG, PNG, HEIC or WebP.");
  }
  if (
    !meta.width ||
    !meta.height ||
    !["jpeg", "png", "webp", "heif", "avif"].includes(meta.format ?? "")
  )
    throw new PhotoError("That file isn't a photo we can use. Try a JPG, PNG, HEIC or WebP.");
  if (Math.min(meta.width, meta.height) < MIN_SIDE)
    throw new PhotoError("That photo is too small. Use one at least 300 pixels on each side.");
  const { data, info } = await sharp(input, { limitInputPixels: 60_000_000 })
    .rotate() // apply the phone's orientation, then the tag is dropped with the rest
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, contentType: "image/webp" as const };
}
