import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cleanVideo, inspectVideo, VideoError } from "@/lib/photos/video";

const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/video/${name}`));
const has = (buf: Uint8Array, text: string) =>
  Buffer.from(buf).includes(Buffer.from(text, "latin1"));
/** ffmpeg decodes every frame: any broken offset or box shows up as an error. */
const decodes = (buf: Uint8Array, ext: string) => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "amor-video-")), `clip.${ext}`);
  writeFileSync(file, buf);
  return execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "null", "-"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
};

describe("checking a clip", () => {
  it("reads a real MP4's length and codec", () => {
    const v = inspectVideo(fixture("short-faststart.mp4"));
    expect(v.seconds).toBeCloseTo(3, 1);
    expect(v.codec).toBe("avc1");
    expect(v.contentType).toBe("video/mp4");
  });
  it("reads the picture size, upright", () => {
    expect(inspectVideo(fixture("short-faststart.mp4"))).toMatchObject({ width: 160, height: 284 });
    // A phone held upright records landscape frames plus "turn 90°": shown portrait.
    expect(inspectVideo(fixture("rotated.mp4"))).toMatchObject({ width: 160, height: 284 });
  });
  it("reads a MOV too", () => {
    const v = inspectVideo(fixture("short.mov"));
    expect(v.seconds).toBeCloseTo(3, 1);
    expect(v.contentType).toBe("video/quicktime");
  });
  it("refuses clips over 15 seconds", () => {
    expect(() => inspectVideo(fixture("long.mp4"))).toThrow(VideoError);
    expect(() => inspectVideo(fixture("long.mp4"))).toThrow(/15 seconds/);
  });
  it("chat videos can be longer (up to 30 seconds)", () => {
    expect(inspectVideo(fixture("long.mp4"), { maxSeconds: 30 }).seconds).toBeCloseTo(17, 0);
  });
  it("refuses files that aren't videos, and sound with no picture", () => {
    expect(() => inspectVideo(fixture("not-video.mp4"))).toThrow(VideoError);
    expect(() => inspectVideo(fixture("audio-only.mp4"))).toThrow(VideoError);
  });
  it("refuses anything over 25 MB without reading it", () => {
    expect(() => inspectVideo(new Uint8Array(25 * 1024 * 1024 + 1))).toThrow(/25 MB/);
  });
});

describe("cleaning a clip", () => {
  for (const [name, ext] of [
    ["short-faststart.mp4", "mp4"],
    ["short.mov", "mov"],
  ] as const) {
    it(`${name}: removes the location and other tags, and still plays`, () => {
      const before = fixture(name);
      expect(has(before, "+06.4550")).toBe(true); // the made-up Lagos location
      const after = cleanVideo(before);
      expect(has(after, "+06.4550")).toBe(false);
      expect(has(after, "udta")).toBe(false);
      expect(has(after, "\xa9xyz")).toBe(false);
      expect(has(after, "loci")).toBe(false);
      expect(after.length).toBeLessThan(before.length);
      expect(decodes(after, ext)).toBe(""); // every frame decodes
      expect(inspectVideo(after).seconds).toBeCloseTo(3, 1);
    });
  }
  it("clears when it was recorded", () => {
    const after = cleanVideo(fixture("short-faststart.mp4"));
    const probe = (buf: Uint8Array) => {
      const file = path.join(mkdtempSync(path.join(tmpdir(), "amor-video-")), "c.mp4");
      writeFileSync(file, buf);
      return execFileSync(
        "ffprobe",
        ["-v", "error", "-show_entries", "format_tags:stream_tags", "-of", "json", file],
        {
          encoding: "utf8",
        },
      );
    };
    expect(probe(fixture("short-faststart.mp4"))).toContain("2026-12-01");
    expect(probe(after)).not.toContain("2026-12-01");
  });
});
