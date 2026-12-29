"use client";

import { MediaQueue } from "@/components/moderation/MediaQueue";
import type { QueueItem } from "@/lib/moderation/media-types";

// A made-up poster (a gradient, never a real person) and a trailer with no file behind it.
const POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#6B1D2F"/><stop offset="1" stop-color="#FF6B4A"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/><text x="30" y="440" font-size="44" font-family="sans-serif" fill="#fff">GAMES NIGHT</text></svg>',
  );
const ITEMS: QueueItem[] = [
  {
    id: "00000000-0000-4000-8000-000000000901",
    eventName: "Games Night",
    organisation: "Lagos Vibes",
    kind: "poster",
    url: POSTER,
    startsAt: "2026-12-27T18:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000902",
    eventName: "Afrobeats Night",
    organisation: "Lagos Vibes",
    kind: "trailer",
    url: "/samples/none.mp4",
    startsAt: "2026-12-28T19:00:00Z",
  },
];

/** Design preview: deciding works on screen; nothing is saved. */
export function SampleMediaQueue() {
  return (
    <MediaQueue
      initial={ITEMS}
      actions={{
        decide: async (_id, approve, reason) =>
          !approve && !reason.trim()
            ? { error: "Add a reason the organiser can act on." }
            : { ok: true },
      }}
    />
  );
}
