import "server-only";

/**
 * Checks a recorded voice intro before it is stored. Phones record Opus in WebM or Ogg
 * (Chrome, Firefox, Android) or AAC in MP4 (older iPhones). We check the file really is one
 * of those by its first bytes, never trusting the name or type the browser claims.
 */
export class VoiceError extends Error {}

export const MAX_VOICE_SECONDS = 30;
/** 30 s at up to 128 kbps is about 480 KB; Opus at 24 kbps is about 90 KB. */
export const MAX_VOICE_BYTES = 600 * 1024;
const MIN_BYTES = 1000;

const FORMATS = [
  {
    test: (b: Buffer) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
    contentType: "audio/webm",
    extension: "webm",
  },
  {
    test: (b: Buffer) => b.subarray(0, 4).toString("latin1") === "OggS",
    contentType: "audio/ogg",
    extension: "ogg",
  },
  {
    test: (b: Buffer) => b.subarray(4, 8).toString("latin1") === "ftyp",
    contentType: "audio/mp4",
    extension: "m4a",
  },
] as const;

/** Limits: voice intros by default; chat voice notes pass { seconds: 60, bytes: 1.2 MB }. */
export type VoiceLimits = { seconds: number; bytes: number };
export const CHAT_VOICE_LIMITS: VoiceLimits = { seconds: 60, bytes: Math.round(1.2 * 1024 * 1024) };

export function checkVoice(
  data: Buffer,
  durationS: number,
  limits: VoiceLimits = { seconds: MAX_VOICE_SECONDS, bytes: MAX_VOICE_BYTES },
) {
  if (data.byteLength > limits.bytes)
    throw new VoiceError("That recording is too big. Try recording it again.");
  if (data.byteLength < MIN_BYTES) throw new VoiceError("That recording is empty. Try again.");
  const format = FORMATS.find((f) => f.test(data));
  if (!format) throw new VoiceError("That isn't a recording we can use. Try recording it again.");
  if (!Number.isFinite(durationS) || durationS < 0.5)
    throw new VoiceError("That recording is too short. Say a little more.");
  if (durationS > limits.seconds + 0.5)
    throw new VoiceError(
      limits.seconds === MAX_VOICE_SECONDS
        ? "Voice intros can be up to 30 seconds."
        : `Voice notes can be up to ${limits.seconds} seconds.`,
    );
  return {
    contentType: format.contentType,
    extension: format.extension,
    durationS: Math.min(limits.seconds, Math.round(durationS * 10) / 10),
  };
}
