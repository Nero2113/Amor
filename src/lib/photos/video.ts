import app from "@/content/app.json";

/**
 * Short profile clips (MP4 or MOV, up to 15 s and 25 MB). Phones store where and when a clip was
 * recorded in tag boxes (`udta`, `meta`, `uuid`: QuickTime ©xyz, Apple keys, 3GPP loci, XMP).
 * `inspectVideo` checks the file really is a playable clip; `cleanVideo` removes those boxes and the
 * recording dates, then fixes the chunk offsets so the picture still plays. No re-encoding: the
 * frames are copied byte for byte.
 */
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 15;
const P = app.onboarding.steps.photos;

export class VideoError extends Error {}

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf"]);
const TAGS = new Set(["udta", "meta", "uuid"]);
const CODECS = new Set(["avc1", "avc3", "hvc1", "hev1"]);

type Box = { type: string; start: number; header: number; size: number };

function boxes(buf: Uint8Array, start: number, end: number): Box[] {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const out: Box[] = [];
  let at = start;
  while (at + 8 <= end) {
    let size = v.getUint32(at);
    let header = 8;
    if (size === 1) {
      if (at + 16 > end) throw new VideoError(P.videoNotVideo);
      size = Number(v.getBigUint64(at + 8));
      header = 16;
    } else if (size === 0) size = end - at;
    if (size < header || at + size > end) throw new VideoError(P.videoNotVideo);
    const type = String.fromCharCode(buf[at + 4]!, buf[at + 5]!, buf[at + 6]!, buf[at + 7]!);
    out.push({ type, start: at, header, size });
    at += size;
  }
  return out;
}
const child = (buf: Uint8Array, box: Box, type: string) =>
  boxes(buf, box.start + box.header, box.start + box.size).find((b) => b.type === type);
const fourcc = (buf: Uint8Array, at: number) =>
  String.fromCharCode(buf[at]!, buf[at + 1]!, buf[at + 2]!, buf[at + 3]!);

export type VideoInfo = {
  seconds: number;
  /** The picture's size as shown (after the track's rotation). */
  width: number;
  height: number;
  codec: string;
  contentType: "video/mp4" | "video/quicktime";
};

/** Is this a clip we can show? Throws VideoError with words for the member if not. */
export function inspectVideo(
  buf: Uint8Array,
  opts: { maxSeconds?: number; maxBytes?: number } = {},
): VideoInfo {
  const maxSeconds = opts.maxSeconds ?? MAX_VIDEO_SECONDS;
  if (buf.length > (opts.maxBytes ?? MAX_VIDEO_BYTES)) throw new VideoError(P.videoTooBig);
  const top = boxes(buf, 0, buf.length);
  const ftyp = top[0]?.type === "ftyp" ? top[0] : undefined;
  const moov = top.find((b) => b.type === "moov");
  if (!ftyp || !moov || !top.some((b) => b.type === "mdat")) throw new VideoError(P.videoNotVideo);
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  const mvhd = child(buf, moov, "mvhd");
  if (!mvhd) throw new VideoError(P.videoNotVideo);
  const at = mvhd.start + mvhd.header;
  const version = buf[at]!;
  const scale = v.getUint32(at + (version === 1 ? 20 : 12));
  const duration = version === 1 ? Number(v.getBigUint64(at + 24)) : v.getUint32(at + 16);
  if (!scale) throw new VideoError(P.videoNotVideo);
  const seconds = duration / scale;

  let codec: string | undefined;
  let width = 0;
  let height = 0;
  for (const trak of boxes(buf, moov.start + moov.header, moov.start + moov.size)) {
    if (trak.type !== "trak") continue;
    const mdia = child(buf, trak, "mdia");
    const hdlr = mdia && child(buf, mdia, "hdlr");
    if (!mdia || !hdlr || fourcc(buf, hdlr.start + hdlr.header + 8) !== "vide") continue;
    const tkhd = child(buf, trak, "tkhd");
    if (tkhd) {
      // tkhd ends with the display matrix (9 × 4 bytes) and then width and height (16.16 fixed).
      const end = tkhd.start + tkhd.size;
      width = Math.round(v.getUint32(end - 8) / 65536);
      height = Math.round(v.getUint32(end - 4) / 65536);
      const a = v.getInt32(end - 44); // matrix a: 0 when turned by 90° or 270°
      if (a === 0) [width, height] = [height, width];
    }
    const minf = child(buf, mdia, "minf");
    const stbl = minf && child(buf, minf, "stbl");
    const stsd = stbl && child(buf, stbl, "stsd");
    if (stsd) codec = fourcc(buf, stsd.start + stsd.header + 12);
    break;
  }
  if (!codec) throw new VideoError(P.videoNoPicture);
  if (!CODECS.has(codec)) throw new VideoError(P.videoFormat);
  if (seconds > maxSeconds + 0.5)
    throw new VideoError(P.videoTooLong.replace("15", String(maxSeconds)));
  const brand = fourcc(buf, ftyp.start + 8);
  return {
    seconds,
    width,
    height,
    codec,
    contentType: brand === "qt  " ? "video/quicktime" : "video/mp4",
  };
}

/** The clip without its tag boxes (location, device, dates) and with recording times zeroed. */
export function cleanVideo(buf: Uint8Array): Uint8Array {
  const removed: { start: number; size: number }[] = [];
  const parts: Uint8Array[] = [];

  const header = (box: Box, size: number) => {
    const h = new Uint8Array(box.header);
    const v = new DataView(h.buffer);
    if (box.header === 16) {
      v.setUint32(0, 1);
      v.setBigUint64(8, BigInt(size));
    } else v.setUint32(0, size);
    h.set(buf.subarray(box.start + 4, box.start + 8), 4);
    return h;
  };
  /** A box with its tag children dropped, recursively; returns its new bytes. */
  const rebuild = (box: Box): Uint8Array[] => {
    if (!CONTAINERS.has(box.type)) {
      const copy = buf.slice(box.start, box.start + box.size);
      if (box.type === "mvhd" || box.type === "tkhd" || box.type === "mdhd") {
        // version (1 byte), flags (3), then creation and modification times: 4 or 8 bytes each.
        const width = copy[box.header] === 1 ? 8 : 4;
        copy.fill(0, box.header + 4, box.header + 4 + 2 * width);
      }
      return [copy];
    }
    const inner: Uint8Array[] = [];
    for (const c of boxes(buf, box.start + box.header, box.start + box.size)) {
      if (TAGS.has(c.type)) removed.push({ start: c.start, size: c.size });
      else inner.push(...rebuild(c));
    }
    const size = box.header + inner.reduce((n, p) => n + p.length, 0);
    return [header(box, size), ...inner];
  };

  for (const b of boxes(buf, 0, buf.length)) {
    if (TAGS.has(b.type)) removed.push({ start: b.start, size: b.size });
    else if (b.type === "moov") parts.push(...rebuild(b));
    else parts.push(buf.subarray(b.start, b.start + b.size));
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }

  // Chunk offsets point into the picture data: move each back by the tag bytes removed before it.
  const shift = (offset: number) =>
    removed.reduce((n, r) => (r.start + r.size <= offset ? n + r.size : n), 0);
  const v = new DataView(out.buffer);
  const walk = (start: number, end: number) => {
    for (const b of boxes(out, start, end)) {
      if (CONTAINERS.has(b.type)) walk(b.start + b.header, b.start + b.size);
      else if (b.type === "stco" || b.type === "co64") {
        const count = v.getUint32(b.start + b.header + 4);
        for (let i = 0; i < count; i++) {
          if (b.type === "stco") {
            const p = b.start + b.header + 8 + i * 4;
            const o = v.getUint32(p);
            v.setUint32(p, o - shift(o));
          } else {
            const p = b.start + b.header + 8 + i * 8;
            const o = Number(v.getBigUint64(p));
            v.setBigUint64(p, BigInt(o - shift(o)));
          }
        }
      }
    }
  };
  walk(0, out.length);
  return out;
}
