"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { advance } from "@/lib/onboarding/progress";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { loadPhotos, MAX_PHOTOS, MIN_PHOTOS, type MemberPhoto } from "./data";
import { parseCrop, type Crop } from "./crop";
import { PhotoError, processPhoto } from "./process";
import { clipSlotError, isIncomingPath } from "./clips";
import { cleanVideo, inspectVideo, MAX_VIDEO_BYTES, VideoError } from "./video";

export type PhotosState = { photos: MemberPhoto[]; error?: string };
const P = app.onboarding.steps.photos;
const TRY_AGAIN = "We couldn't save that just now. Try again in a moment.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function member() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fonboarding%2Fphotos");
  return { supabase, uid };
}
const failed = async (
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  uid: string,
  error: string,
  log?: string,
): Promise<PhotosState> => {
  if (log) console.error(`photos: ${log}`);
  return { photos: await loadPhotos(supabase, uid), error };
};

/**
 * Put a photo in frame `position` (1-6; frame 1 is the main photo). A photo already in that
 * frame is replaced. Whatever the device sent, the server re-encodes it (upright, at most
 * 1600px, WebP, no location or camera data) before it is stored in the member's folder.
 */
export async function addPhoto(form: FormData): Promise<PhotosState> {
  const { supabase, uid } = await member();
  const file = form.get("photo");
  const position = Number(form.get("position"));
  if (
    !(file instanceof File) ||
    file.size === 0 ||
    !Number.isInteger(position) ||
    position < 1 ||
    position > MAX_PHOTOS
  )
    return failed(supabase, uid, P.pickError);
  const crop = parseCrop({
    x: form.get("cropX"),
    y: form.get("cropY"),
    zoom: form.get("cropZoom"),
  });
  if (!crop) return failed(supabase, uid, TRY_AGAIN);

  let clean;
  try {
    clean = await processPhoto(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    if (e instanceof PhotoError) return failed(supabase, uid, e.message);
    throw e;
  }

  // Only the server writes photo files (members can't upload raw files themselves), always
  // into the signed-in member's own folder, and only after cleaning.
  const admin = createAdminClient();
  if (!admin)
    return failed(supabase, uid, TRY_AGAIN, "upload: SUPABASE_SERVICE_ROLE_KEY is not set");
  const path = `${uid}/${randomUUID()}.webp`;
  const up = await admin.storage
    .from("photos")
    .upload(path, clean.data, { contentType: clean.contentType, upsert: false });
  if (up.error) return failed(supabase, uid, TRY_AGAIN, `upload ${up.error.message}`);

  const { data: old } = await supabase
    .from("photos")
    .select("id, storage_path")
    .eq("user_id", uid)
    .eq("position", position)
    .maybeSingle();
  const fields = {
    kind: "photo",
    storage_path: path,
    width: clean.width,
    height: clean.height,
    crop_x: crop.x,
    crop_y: crop.y,
    crop_zoom: crop.zoom,
  };
  const { error } = old
    ? await supabase.from("photos").update(fields).eq("id", old.id)
    : await supabase.from("photos").insert({ user_id: uid, position, ...fields });
  if (error) {
    await supabase.storage.from("photos").remove([path]); // don't leave a stray file behind
    return failed(supabase, uid, TRY_AGAIN, `record ${error.code}`);
  }
  if (old) {
    const gone = await supabase.storage.from("photos").remove([old.storage_path]);
    if (gone.error) console.error(`photos: replaced file left behind (${gone.error.message})`);
  }
  return { photos: await loadPhotos(supabase, uid) };
}

/**
 * Step 1 of adding a clip to frame `position` (2-6): a one-time link to upload the file straight
 * to storage from the phone (clips are too big to send through the app's own server). The file
 * lands in `{uid}/incoming/` where only the server picks it up, after checking (step 2).
 */
export async function startClip(
  position: number,
  size: number,
): Promise<{ path?: string; token?: string; error?: string }> {
  const { supabase, uid } = await member();
  if (!Number.isFinite(size) || size <= 0) return { error: P.videoNotVideo };
  if (size > MAX_VIDEO_BYTES) return { error: P.videoTooBig };
  const { data: current, error } = await supabase
    .from("photos")
    .select("position, kind")
    .eq("user_id", uid);
  if (error) return { error: TRY_AGAIN };
  const slot = clipSlotError(position, current ?? []);
  if (slot) return { error: slot };
  const admin = createAdminClient();
  if (!admin) {
    console.error("photos: clip upload needs SUPABASE_SERVICE_ROLE_KEY");
    return { error: TRY_AGAIN };
  }
  const path = `${uid}/incoming/${randomUUID()}`;
  const link = await admin.storage.from("photos").createSignedUploadUrl(path);
  if (link.error) {
    console.error(`photos: clip link (${link.error.message})`);
    return { error: TRY_AGAIN };
  }
  return { path, token: link.data.token };
}

/**
 * Step 2: the server checks the uploaded clip (a real MP4/MOV with a picture, 15 s and 25 MB at
 * most), strips where and when it was recorded, stores the clean copy and puts it in the frame.
 * The upload itself is always deleted.
 */
export async function finishClip(position: number, incoming: string): Promise<PhotosState> {
  const { supabase, uid } = await member();
  if (!isIncomingPath(uid, incoming)) return failed(supabase, uid, TRY_AGAIN);
  const admin = createAdminClient();
  if (!admin) return failed(supabase, uid, TRY_AGAIN, "clip: SUPABASE_SERVICE_ROLE_KEY is not set");
  const drop = () => admin.storage.from("photos").remove([incoming]);
  try {
    const { data: current } = await supabase
      .from("photos")
      .select("id, position, kind, storage_path")
      .eq("user_id", uid);
    const slot = clipSlotError(position, current ?? []);
    if (slot) return failed(supabase, uid, slot);

    const got = await admin.storage.from("photos").download(incoming);
    if (got.error) return failed(supabase, uid, TRY_AGAIN, `clip download ${got.error.message}`);
    let info, clean;
    try {
      const raw = new Uint8Array(await got.data.arrayBuffer());
      info = inspectVideo(raw);
      clean = cleanVideo(raw);
    } catch (e) {
      if (e instanceof VideoError) return failed(supabase, uid, e.message);
      throw e;
    }
    const ext = info.contentType === "video/quicktime" ? "mov" : "mp4";
    const path = `${uid}/${randomUUID()}.${ext}`;
    const up = await admin.storage
      .from("photos")
      .upload(path, clean, { contentType: info.contentType, upsert: false });
    if (up.error) return failed(supabase, uid, TRY_AGAIN, `clip upload ${up.error.message}`);

    const old = current?.find((p) => p.position === position);
    const fields = {
      kind: "video",
      storage_path: path,
      width: info.width || 1080,
      height: info.height || 1920,
      crop_x: 0.5,
      crop_y: 0.5,
      crop_zoom: 1,
    };
    const { error } = old
      ? await supabase.from("photos").update(fields).eq("id", old.id)
      : await supabase.from("photos").insert({ user_id: uid, position, ...fields });
    if (error) {
      await admin.storage.from("photos").remove([path]);
      return failed(
        supabase,
        uid,
        error.code === "23514" ? P.clipLimit : TRY_AGAIN,
        `clip record ${error.code}`,
      );
    }
    if (old) {
      const gone = await supabase.storage.from("photos").remove([old.storage_path]);
      if (gone.error) console.error(`photos: replaced file left behind (${gone.error.message})`);
    }
    return { photos: await loadPhotos(supabase, uid) };
  } finally {
    const gone = await drop();
    if (gone.error) console.error(`photos: incoming clip left behind (${gone.error.message})`);
  }
}

export async function removePhoto(id: string): Promise<PhotosState> {
  const { supabase, uid } = await member();
  if (!UUID.test(id)) return failed(supabase, uid, TRY_AGAIN);
  const { data: path, error } = await supabase.rpc("remove_photo", { photo_id: id });
  if (error) return failed(supabase, uid, TRY_AGAIN, `remove ${error.code}`);
  if (path) {
    const gone = await supabase.storage.from("photos").remove([path as string]);
    if (gone.error) console.error(`photos: file left behind (${gone.error.message})`);
  }
  return { photos: await loadPhotos(supabase, uid) };
}

/** Save the part of a photo a member chose to show (their own photos only; row security applies). */
export async function setPhotoCrop(id: string, input: Crop): Promise<PhotosState> {
  const { supabase, uid } = await member();
  const crop = parseCrop(input);
  if (!UUID.test(id) || !crop) return failed(supabase, uid, TRY_AGAIN);
  const { error } = await supabase
    .from("photos")
    .update({ crop_x: crop.x, crop_y: crop.y, crop_zoom: crop.zoom })
    .eq("id", id)
    .eq("user_id", uid);
  if (error) return failed(supabase, uid, TRY_AGAIN, `crop ${error.code}`);
  return { photos: await loadPhotos(supabase, uid) };
}

export async function makeMainPhoto(id: string): Promise<PhotosState> {
  const { supabase, uid } = await member();
  if (!UUID.test(id)) return failed(supabase, uid, TRY_AGAIN);
  const { error } = await supabase.rpc("make_main_photo", { photo_id: id });
  if (error) return failed(supabase, uid, TRY_AGAIN, `main ${error.code}`);
  return { photos: await loadPhotos(supabase, uid) };
}

/** The board is ready to leave: at least 2 photos, one of them in the Main frame. */
async function boardError(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  uid: string,
): Promise<string | null> {
  const { data } = await supabase.from("photos").select("position, kind").eq("user_id", uid);
  if ((data?.filter((p) => p.kind !== "video").length ?? 0) < MIN_PHOTOS) return P.minError; // clips are extra
  if (!data?.some((p) => p.position === 1)) return P.mainError;
  return null;
}

/** "Next" on the photos step. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the last result
export async function finishPhotos(_prev: { error?: string }): Promise<{ error?: string }> {
  const { supabase, uid } = await member();
  const error = await boardError(supabase, uid);
  if (error) return { error };
  if (!(await advance(supabase, uid, "photos"))) return { error: TRY_AGAIN };
  redirect("/onboarding/prompts");
}

/** "Save changes" on Edit profile › Photos: the same checks, then back to the profile. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the last result
export async function saveProfilePhotos(_prev: { error?: string }): Promise<{ error?: string }> {
  const { supabase, uid } = await member();
  const error = await boardError(supabase, uid);
  if (error) return { error };
  redirect("/profile?saved=1");
}
