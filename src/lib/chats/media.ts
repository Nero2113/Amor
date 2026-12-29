const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** A chat video uploaded straight from the phone waits at `{match}/incoming/{uuid}` for checking. */
export const isChatIncoming = (matchId: string, path: string) =>
  new RegExp(`^${matchId}/incoming/${UUID}$`, "i").test(path);

/** Photos and videos live in chat-media; voice notes in chat-voice. */
export const mediaBucket = (path: string) =>
  /\.(webp|mp4|mov)$/i.test(path) ? "chat-media" : "chat-voice";

/** Chat videos can be a little longer than profile clips. */
export const CHAT_VIDEO_SECONDS = 30;
