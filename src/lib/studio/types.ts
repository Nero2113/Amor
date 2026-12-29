export type MediaKind = "poster" | "trailer";
export type MediaStatus = "waiting" | "approved" | "declined";
/** A poster or trailer on one of the organiser's events, with a 1-hour link to view it. */
export type StudioMedia = {
  id: string;
  eventId: string;
  kind: MediaKind;
  status: MediaStatus;
  reason: string | null;
  url: string | null;
};
export type MediaResult = { media?: StudioMedia[]; error?: string };

/** What the Studio's media step uploads through (the design preview passes stand-ins). */
export type MediaActions = {
  uploadPoster: (eventId: string, form: FormData) => Promise<MediaResult>;
  startTrailer: (
    eventId: string,
    size: number,
  ) => Promise<{ path?: string; token?: string; error?: string }>;
  finishTrailer: (eventId: string, incoming: string) => Promise<MediaResult>;
  remove: (eventId: string, kind: MediaKind) => Promise<MediaResult>;
};
