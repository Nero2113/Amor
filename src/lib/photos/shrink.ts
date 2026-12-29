import { assessPhoto, toGray, type PhotoIssue } from "./quality";

/**
 * Get a picked photo ready on the device: shrink it so it uploads quickly on mobile data, and
 * run the friendly quality check. The server still re-encodes it and strips all metadata; this
 * step is only for speed and advice. If the browser can't read the file (some HEIC files), the
 * original is sent as it is and the server decides.
 */
const LONG_SIDE = 2000;
const SAMPLE_SIDE = 240;

export type PreparedPhoto = {
  blob: Blob;
  /** Size of the photo as it will be stored (upright), or null if the browser couldn't read it. */
  width: number | null;
  height: number | null;
  issues: PhotoIssue[];
};

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { blob: file, width: null, height: null, issues: [] };
  }
  const { width: ow, height: oh } = bitmap;

  // Quality check on a small greyscale copy.
  const k = SAMPLE_SIDE / Math.max(ow, oh);
  const sw = Math.max(8, Math.round(ow * k)),
    sh = Math.max(8, Math.round(oh * k));
  const sample = document.createElement("canvas");
  sample.width = sw;
  sample.height = sh;
  const sctx = sample.getContext("2d", { willReadFrequently: true });
  let issues: PhotoIssue[] = [];
  if (sctx) {
    sctx.drawImage(bitmap, 0, 0, sw, sh);
    const gray = toGray(sctx.getImageData(0, 0, sw, sh).data);
    issues = assessPhoto({ gray, width: sw, height: sh, originalWidth: ow, originalHeight: oh });
  }

  // Shrink for upload.
  const scale = Math.min(1, LONG_SIDE / Math.max(ow, oh));
  const w = Math.round(ow * scale),
    h = Math.round(oh * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  return { blob: blob && blob.size < file.size ? blob : file, width: w, height: h, issues };
}

/** Turn a photo a quarter clockwise on the device (as a JPEG, ready to upload). */
export async function rotateQuarter(
  blob: Blob,
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const { width: w, height: h } = bitmap;
  const canvas = document.createElement("canvas");
  canvas.width = h;
  canvas.height = w;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("photos: can't rotate here");
  ctx.translate(h, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  if (!out) throw new Error("photos: can't rotate here");
  return { blob: out, width: h, height: w };
}
