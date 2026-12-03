import { normaliseCode } from "@/lib/events/code";
import type { CheckInResult } from "@/lib/events/types";

/** Design previews: the code K7MQ3P checks in to "Afrobeats Night"; anything else is wrong. */
export async function sampleCheckIn(code: string): Promise<CheckInResult> {
  return normaliseCode(code) === "K7MQ3P"
    ? { result: "ok", name: "Afrobeats Night" }
    : { result: "wrong" };
}
