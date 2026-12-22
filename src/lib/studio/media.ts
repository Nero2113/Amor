"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { cleanVideo, VideoError } from "@/lib/photos/video";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import {
  inspectTrailer,
  isIncomingTrailer,
  PosterError,
  processPoster,
  TRAILER_MAX_BYTES,
} from "./process";
import { BUCKET, mediaUrls } from "./storage";
import type { MediaKind, MediaResult, StudioMedia } from "./types";

const T = app.studio.media;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function organiser() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fstudio");
  return { supabase, uid: String(uid) };
}
type Session = Awaited<ReturnType<typeof organiser>>;

/** The organiser's posters and trailers, each with a 1-hour link. */
export async function myMediaAction(): Promise<StudioMedia[]> {
  const { supabase } = await organiser();
  return loadMine(supabase);
}

async function loadMine(supabase: Session["supabase"]): Promise<StudioMedia[]> {
  const { data, error } = await supabase.rpc("organiser_media");
  if (error) return [];
  const rows = (data ?? []) as {
    id: string;
    event_id: string;
    kind: MediaKind;
    status: StudioMedia["status"];
    reason: string | null;
    storage_path: string;
  }[];
  const admin = createAdminClient();
  const urls = admin
    ? await mediaUrls(
        admin,
        rows.map((r) => r.storage_path),
      )
    : {};
  return rows.map((r) => ({
    id: r.id,
    eventId: r.event_id,
    kind: r.kind,
    status: r.status,
    reason: r.reason,
    url: urls[r.storage_path] ?? null,
  }));
}

/** Store a cleaned file and attach it to the event (it then waits for staff); deletes what it replaced. */
async function attach(
  s: Session,
  eventId: string,
  kind: MediaKind,
  data: Uint8Array,
  contentType: string,
  ext: string,
): Promise<MediaResult> {
  const admin = createAdminClient();
  if (!admin) {
    console.error("studio: media upload needs SUPABASE_SERVICE_ROLE_KEY");
    return { error: T.failed };
  }
  const path = `${s.uid}/${randomUUID()}.${ext}`;
  const up = await admin.storage.from(BUCKET).upload(path, data, { contentType, upsert: false });
  if (up.error) {
    console.error(`studio: upload (${up.error.message})`);
    return { error: T.failed };
  }
  const { data: old, error } = await s.supabase.rpc("organiser_set_media", {
    p_event: eventId,
    p_kind: kind,
    p_path: path,
  });
  if (error) {
    await admin.storage.from(BUCKET).remove([path]);
    return { error: T.failed };
  }
  if (typeof old === "string" && old) {
    const gone = await admin.storage.from(BUCKET).remove([old]);
    if (gone.error) console.error(`studio: replaced file left behind (${gone.error.message})`);
  }
  return { media: await loadMine(s.supabase) };
}

export async function uploadPosterAction(eventId: string, form: FormData): Promise<MediaResult> {
  if (!UUID.test(eventId)) return { error: T.failed };
  const s = await organiser();
  const file = form.get("poster");
  if (!(file instanceof File) || file.size === 0) return { error: T.posterNotPhoto };
  try {
    const { data, contentType } = await processPoster(Buffer.from(await file.arrayBuffer()));
    return await attach(s, eventId, "poster", data, contentType, "webp");
  } catch (e) {
    if (e instanceof PosterError) return { error: e.message };
    throw e;
  }
}

/** Step 1 of a trailer: a one-time link to upload straight to storage (too big for the app's server). */
export async function startTrailerAction(
  eventId: string,
  size: number,
): Promise<{ path?: string; token?: string; error?: string }> {
  if (!UUID.test(eventId)) return { error: T.failed };
  if (!Number.isFinite(size) || size <= 0) return { error: T.failed };
  if (size > TRAILER_MAX_BYTES) return { error: T.trailerTooBig };
  const { uid } = await organiser();
  const admin = createAdminClient();
  if (!admin) return { error: T.failed };
  const path = `${uid}/incoming/${randomUUID()}`;
  const link = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (link.error) {
    console.error(`studio: trailer link (${link.error.message})`);
    return { error: T.failed };
  }
  return { path, token: link.data.token };
}

/** Step 2: check the uploaded trailer, strip where and when it was recorded, attach the clean copy. */
export async function finishTrailerAction(eventId: string, incoming: string): Promise<MediaResult> {
  if (!UUID.test(eventId)) return { error: T.failed };
  const s = await organiser();
  if (!isIncomingTrailer(s.uid, incoming)) return { error: T.failed };
  const admin = createAdminClient();
  if (!admin) return { error: T.failed };
  try {
    const got = await admin.storage.from(BUCKET).download(incoming);
    if (got.error) return { error: T.failed };
    const raw = new Uint8Array(await got.data.arrayBuffer());
    let info, clean;
    try {
      info = inspectTrailer(raw);
      clean = cleanVideo(raw);
    } catch (e) {
      if (e instanceof VideoError) return { error: e.message };
      throw e;
    }
    const mov = info.contentType === "video/quicktime";
    return await attach(s, eventId, "trailer", clean, info.contentType, mov ? "mov" : "mp4");
  } finally {
    const gone = await admin.storage.from(BUCKET).remove([incoming]);
    if (gone.error) console.error(`studio: incoming trailer left behind (${gone.error.message})`);
  }
}

export async function removeMediaAction(eventId: string, kind: MediaKind): Promise<MediaResult> {
  if (!UUID.test(eventId) || (kind !== "poster" && kind !== "trailer")) return { error: T.failed };
  const s = await organiser();
  const { data: old, error } = await s.supabase.rpc("organiser_remove_media", {
    p_event: eventId,
    p_kind: kind,
  });
  if (error) return { error: T.failed };
  const admin = createAdminClient();
  if (admin && typeof old === "string" && old) await admin.storage.from(BUCKET).remove([old]);
  return { media: await loadMine(s.supabase) };
}
