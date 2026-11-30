// @vitest-environment node
import { describe, expect, it } from "vitest";
import { checkVoice, MAX_VOICE_BYTES, VoiceError } from "@/lib/voice/check";

// Just the first bytes of each format (no real recording, no real person's voice).
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(4000, 1)]);
const OGG = Buffer.concat([Buffer.from("OggS"), Buffer.alloc(4000, 1)]);
const MP4 = Buffer.concat([
  Buffer.from([0, 0, 0, 0x18]),
  Buffer.from("ftypM4A "),
  Buffer.alloc(4000, 1),
]);

describe("checkVoice: only short, real audio recordings are kept", () => {
  it("accepts WebM, Ogg (Opus) and MP4 audio, and says which", () => {
    expect(checkVoice(WEBM, 12.4)).toEqual({
      contentType: "audio/webm",
      extension: "webm",
      durationS: 12.4,
    });
    expect(checkVoice(OGG, 5)).toMatchObject({ contentType: "audio/ogg", extension: "ogg" });
    expect(checkVoice(MP4, 30)).toMatchObject({ contentType: "audio/mp4", extension: "m4a" });
  });
  it("rounds the length to a tenth of a second", () => {
    expect(checkVoice(WEBM, 7.26).durationS).toBe(7.3);
  });
  it("refuses anything that isn't audio, whatever it claims to be", () => {
    expect(() => checkVoice(Buffer.from("<script>alert(1)</script>".repeat(50)), 5)).toThrow(
      VoiceError,
    );
    expect(() =>
      checkVoice(Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(2000).fill(0)]), 5),
    ).toThrow(VoiceError); // a JPEG
  });
  it("refuses recordings longer than 30 seconds, empty ones, and silly lengths", () => {
    expect(() => checkVoice(WEBM, 31)).toThrow(/30 seconds/);
    expect(() => checkVoice(WEBM, 0.4)).toThrow(VoiceError);
    expect(() => checkVoice(WEBM, Number.NaN)).toThrow(VoiceError);
  });
  it("refuses files that are too big or too tiny to be a recording", () => {
    expect(() => checkVoice(Buffer.concat([WEBM, Buffer.alloc(MAX_VOICE_BYTES)]), 20)).toThrow(
      VoiceError,
    );
    expect(() => checkVoice(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), 3)).toThrow(VoiceError);
  });
});

describe("chat voice notes (60 seconds, 1.2 MB)", () => {
  const CHAT = { seconds: 60, bytes: 1.2 * 1024 * 1024 };
  const webmOf = (bytes: number) =>
    Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(bytes - 4, 1)]);
  it("takes a 45-second, 900 KB note", () => {
    expect(checkVoice(webmOf(900 * 1024), 45, CHAT).durationS).toBe(45);
  });
  it("refuses 61 seconds", () => {
    expect(() => checkVoice(webmOf(5000), 61, CHAT)).toThrow(VoiceError);
  });
  it("refuses 1.3 MB", () => {
    expect(() => checkVoice(webmOf(1.3 * 1024 * 1024), 30, CHAT)).toThrow(VoiceError);
  });
  it("voice intros keep their 30-second limit", () => {
    expect(() => checkVoice(webmOf(5000), 45)).toThrow(VoiceError);
  });
});
