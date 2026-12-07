"use server";

import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { PhotoError, processPhoto } from "@/lib/photos/process";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { loadMixerPhotos } from "./data";
import type {
  AdminMixer,
  AttentionPayment,
  DoorRow,
  MixerFields,
  MixerPhoto,
  Result,
  ScanResult,
} from "./types";

const A = app.moderation.mixers;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admins only: the database refuses everyone else (42501), and the pages answer not-found. */
async function admin() {
  return createServerClient();
}
const err = (e: { code?: string; message?: string } | null): Result => {
  if (!e) return {};
  if (e.code === "23514") return { error: A.invalid };
  if (e.code === "P0001") return { error: e.message ?? A.failed };
  return { error: A.failed };
};

export async function adminMixersAction(): Promise<AdminMixer[]> {
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_mixers");
  if (error) notFound();
  return ((data ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    name: String(m.name),
    venue: String(m.venue),
    startsAt: String(m.starts_at),
    endsAt: String(m.ends_at),
    status: m.status as AdminMixer["status"],
    sold: Number(m.sold),
    places: Number(m.places),
  }));
}

export async function loadMixerAction(id: string): Promise<MixerFields | null> {
  if (!UUID.test(id)) return null;
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_mixer", { p_id: id });
  if (error || !data) return null;
  const m = data as {
    name: string;
    venue: string;
    area_id: number;
    starts_at: string;
    ends_at: string;
    description: string | null;
    short_description: string | null;
    classes: {
      id: string;
      name: string;
      price_kobo: number;
      places: number | null;
      places_men: number | null;
      places_women: number | null;
      perks: string[];
      vip_see: boolean;
      vip_sit: boolean;
      sold: number;
    }[];
  };
  return {
    name: m.name,
    venue: m.venue,
    areaId: m.area_id,
    startsAt: m.starts_at,
    endsAt: m.ends_at,
    description: m.description ?? "",
    shortDescription: m.short_description ?? "",
    photos: await loadMixerPhotos(supabase, id),
    classes: m.classes.map((c) => ({
      id: c.id,
      name: c.name,
      priceKobo: c.price_kobo,
      places: c.places,
      placesMen: c.places_men,
      placesWomen: c.places_women,
      perks: c.perks,
      vipSee: c.vip_see,
      vipSit: c.vip_sit,
      sold: c.sold,
    })),
  };
}

export async function saveMixerAction(
  id: string | null,
  f: MixerFields,
): Promise<{ id?: string; error?: string }> {
  if (id !== null && !UUID.test(id)) return { error: A.failed };
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_save_mixer", {
    p_id: id,
    p: {
      name: f.name,
      venue: f.venue,
      area_id: f.areaId,
      starts_at: f.startsAt,
      ends_at: f.endsAt,
      description: f.description,
      short_description: f.shortDescription,
      classes: f.classes.map((c) => ({
        id: c.id,
        name: c.name,
        price_kobo: Math.round(c.priceKobo),
        places: c.places,
        places_men: c.placesMen,
        places_women: c.placesWomen,
        perks: c.perks.filter((p) => p.trim()),
        vip_see: c.vipSee,
        vip_sit: c.vipSit,
      })),
    },
  });
  if (error) return err(error);
  return { id: String(data) };
}

export async function cancelMixerAction(id: string, reason: string): Promise<Result> {
  if (!UUID.test(id)) return { error: A.failed };
  const supabase = await admin();
  return err((await supabase.rpc("admin_cancel_mixer", { p_id: id, p_reason: reason })).error);
}

export async function doorListAction(id: string): Promise<DoorRow[]> {
  if (!UUID.test(id)) return [];
  const supabase = await admin();
  const { data } = await supabase.rpc("admin_door_list", { p_mixer: id });
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    ticketId: String(r.ticket_id),
    firstName: String(r.first_name),
    className: String(r.class_name),
    scannedAt: (r.scanned_at as string | null) ?? null,
    seatWith: (r.seat_with as string | null) ?? null,
  }));
}

export async function scanAction(mixerId: string, token: string): Promise<ScanResult> {
  if (!UUID.test(mixerId)) return { result: "wrong" };
  const supabase = await admin();
  const { data } = await supabase.rpc("admin_scan", {
    p_mixer: mixerId,
    p_token: token.slice(0, 200),
  });
  const r = (
    (data ?? []) as {
      result: ScanResult["result"];
      first_name: string | null;
      class_name: string | null;
      mixer_name: string | null;
    }[]
  )[0];
  return r
    ? {
        result: r.result,
        firstName: r.first_name ?? undefined,
        className: r.class_name ?? undefined,
        mixerName: r.mixer_name ?? undefined,
      }
    : { result: "wrong" };
}

export async function removeTicketAction(ticketId: string, reason: string): Promise<Result> {
  if (!UUID.test(ticketId)) return { error: A.failed };
  const supabase = await admin();
  return err(
    (await supabase.rpc("admin_remove_ticket", { p_ticket: ticketId, p_reason: reason })).error,
  );
}

export async function attentionAction(): Promise<AttentionPayment[]> {
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_payments_attention");
  if (error) return [];
  return ((data ?? []) as Record<string, unknown>[]).map((p) => ({
    reference: String(p.reference),
    mixerName: String(p.mixer_name),
    className: String(p.class_name),
    amountKobo: Number(p.amount_kobo),
    status: p.status as AttentionPayment["status"],
    firstName: (p.first_name as string | null) ?? null,
  }));
}

export async function retryRefundAction(reference: string): Promise<Result> {
  if (!/^amor_[0-9a-f]{32}$/.test(reference)) return { error: A.failed };
  const supabase = await admin();
  return err((await supabase.rpc("admin_retry_refund", { p_reference: reference })).error);
}

type PhotoResult = { photos?: MixerPhoto[]; error?: string };

/** Admins: process a picture (upright, ≤ 1600 px, WebP, all metadata removed), store it in the mixer's folder,
 *  then record it; if recording fails (not an admin, 6 already), the file is deleted again. */
export async function addMixerPhotoAction(mixerId: string, form: FormData): Promise<PhotoResult> {
  if (!UUID.test(mixerId)) return { error: A.failed };
  const supabase = await admin();
  const { error: notAdmin } = await supabase.rpc("admin_mixer", { p_id: mixerId });
  if (notAdmin) return { error: A.failed };
  const file = form.get("photo");
  if (!(file instanceof File)) return { error: A.failed };
  let photo;
  try {
    photo = await processPhoto(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    return { error: e instanceof PhotoError ? e.message : A.failed };
  }
  const store = createAdminClient();
  if (!store) return { error: A.failed };
  const path = `${mixerId}/${crypto.randomUUID()}.webp`;
  const { error: upErr } = await store.storage
    .from("mixer-photos")
    .upload(path, photo.data, { contentType: photo.contentType });
  if (upErr) return { error: A.failed };
  const { error } = await supabase.rpc("admin_add_mixer_photo", {
    p_mixer: mixerId,
    p_path: path,
    p_width: photo.width,
    p_height: photo.height,
  });
  if (error) {
    await store.storage.from("mixer-photos").remove([path]);
    return { error: error.code === "P0001" ? A.form.full : A.failed };
  }
  return { photos: await loadMixerPhotos(supabase, mixerId) };
}

export async function removeMixerPhotoAction(
  mixerId: string,
  photoId: string,
): Promise<PhotoResult> {
  if (!UUID.test(mixerId) || !UUID.test(photoId)) return { error: A.failed };
  const supabase = await admin();
  const { data, error } = await supabase.rpc("admin_remove_mixer_photo", { p_photo: photoId });
  if (error) return { error: A.failed };
  await createAdminClient()
    ?.storage.from("mixer-photos")
    .remove([String(data)]);
  return { photos: await loadMixerPhotos(supabase, mixerId) };
}

export async function orderMixerPhotosAction(mixerId: string, ids: string[]): Promise<PhotoResult> {
  if (!UUID.test(mixerId) || ids.length > 6 || !ids.every((id) => UUID.test(id)))
    return { error: A.failed };
  const supabase = await admin();
  const { error } = await supabase.rpc("admin_order_mixer_photos", {
    p_mixer: mixerId,
    p_ids: ids,
  });
  if (error) return { error: A.failed };
  return { photos: await loadMixerPhotos(supabase, mixerId) };
}
