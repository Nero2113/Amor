import app from "@/content/app.json";
import { MAX_PHOTOS } from "./limits";

const P = app.onboarding.steps.photos;
export const MAX_CLIPS = 2;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Why a clip can't go in frame `position` (any frame but the main photo, up to 2 clips), if it can't. */
export function clipSlotError(
  position: number,
  current: { position: number; kind: string }[],
): string | undefined {
  if (!Number.isInteger(position) || position < 2 || position > MAX_PHOTOS) return P.clipNotMain;
  const others = current.filter((p) => p.kind === "video" && p.position !== position).length;
  if (others >= MAX_CLIPS) return P.clipLimit;
}

/** A clip the phone uploaded straight to storage waits at `{uid}/incoming/{uuid}` for checking. */
export const isIncomingPath = (uid: string, path: string) =>
  new RegExp(`^${uid}/incoming/${UUID}$`, "i").test(path);
