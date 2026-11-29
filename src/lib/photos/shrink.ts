/**
 * Shrink a picked photo on the device before upload, so it goes up quickly on mobile data
 * and fits the upload limit. The server still re-encodes it and strips all metadata; this
 * step is only for speed. If the browser can't read the file (some HEIC files), the
 * original is sent and the server decides.
 */
const LONG_SIDE = 2000;

export async function shrinkForUpload(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const scale = Math.min(1, LONG_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  return blob && blob.size < file.size ? blob : file;
}
