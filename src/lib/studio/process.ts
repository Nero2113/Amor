import "server-only";
import sharp from "sharp";
import app from "@/content/app.json";
import { inspectVideo, VideoError, type VideoInfo } from "@/lib/photos/video";

const T = app.studio.media;
const P = app.onboarding.steps.photos;

export class PosterError extends Error {}
export const POSTER_MAX_BYTES = 10 * 1024 * 1024;
export const TRAILER_MAX_BYTES = 40 * 1024 * 1024;
export const TRAILER_MAX_SECONDS = 30;

/**
 * An event poster: turned upright, centre-cropped to 4:5, at most 1080×1350, re-saved as WebP with
 * all metadata removed (location, camera, time).
 */
export async function processPoster(input: Buffer) {
  if (input.byteLength > POSTER_MAX_BYTES) throw new PosterError(T.posterTooBig);
  let meta;
  try {
    meta = await sharp(input, { limitInputPixels: 60_000_000 }).metadata();
  } catch {
    throw new PosterError(T.posterNotPhoto);
  }
  if (
    !meta.width ||
    !meta.height ||
    !["jpeg", "png", "webp", "heif", "avif"].includes(meta.format ?? "")
  )
    throw new PosterError(T.posterNotPhoto);
  if (Math.min(meta.width, meta.height) < 600) throw new PosterError(T.posterTooSmall);
  const data = await sharp(input, { limitInputPixels: 60_000_000 })
    .rotate()
    .resize({
      width: 1080,
      height: 1350,
      fit: "cover",
      position: "centre",
      withoutEnlargement: false,
    })
    .webp({ quality: 82 })
    .toBuffer();
  return { data, contentType: "image/webp" as const };
}

/** A trailer we can show: a real MP4/MOV with a picture, up to 30 seconds and 40 MB. */
export function inspectTrailer(buf: Uint8Array): VideoInfo {
  if (buf.length > TRAILER_MAX_BYTES) throw new VideoError(T.trailerTooBig);
  try {
    return inspectVideo(buf, { maxSeconds: TRAILER_MAX_SECONDS, maxBytes: TRAILER_MAX_BYTES });
  } catch (e) {
    if (e instanceof VideoError && e.message.startsWith(P.videoTooLong.slice(0, 10)))
      throw new VideoError(T.trailerTooLong);
    throw e;
  }
}

const INCOMING = /^[0-9a-f-]{36}\/incoming\/[0-9a-f-]{36}$/;
/** The direct upload the server picks up must be in this organiser's own incoming folder. */
export function isIncomingTrailer(uid: string, path: string): boolean {
  return INCOMING.test(path) && path.startsWith(`${uid}/incoming/`);
}
