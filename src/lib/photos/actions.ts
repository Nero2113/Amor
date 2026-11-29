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

/** "Next" on the photos step: needs at least 2 photos, one of them in the Main frame. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState passes the last result
export async function finishPhotos(_prev: { error?: string }): Promise<{ error?: string }> {
  const { supabase, uid } = await member();
  const { data } = await supabase.from("photos").select("position").eq("user_id", uid);
  if ((data?.length ?? 0) < MIN_PHOTOS) return { error: P.minError };
  if (!data?.some((p) => p.position === 1)) return { error: P.mainError };
  if (!(await advance(supabase, uid, "photos"))) return { error: TRY_AGAIN };
  redirect("/onboarding/prompts");
}
