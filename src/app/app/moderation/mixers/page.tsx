import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { MixerAdmin } from "@/components/moderation/MixerAdmin";
import app from "@/content/app.json";
import {
  addMixerPhotoAction,
  adminMixersAction,
  attentionAction,
  cancelMixerAction,
  doorListAction,
  loadMixerAction,
  orderMixerPhotosAction,
  removeMixerPhotoAction,
  removeTicketAction,
  retryRefundAction,
  saveMixerAction,
  scanAction,
} from "@/lib/mixers/admin-actions";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.moderation.mixers.title, robots: { index: false } };

async function Body() {
  await connection();
  await adminMixersAction(); // not-found for anyone but admins
  const supabase = await createServerClient();
  const { data: areas } = await supabase
    .from("areas")
    .select("id, name")
    .eq("city_id", "lagos")
    .order("name");
  return (
    <MixerAdmin
      areas={(areas ?? []) as { id: number; name: string }[]}
      actions={{
        list: adminMixersAction,
        load: loadMixerAction,
        save: saveMixerAction,
        cancel: cancelMixerAction,
        door: doorListAction,
        scan: scanAction,
        removeTicket: removeTicketAction,
        attention: attentionAction,
        retryRefund: retryRefundAction,
        addPhoto: addMixerPhotoAction,
        removePhoto: removeMixerPhotoAction,
        orderPhotos: orderMixerPhotosAction,
      }}
    />
  );
}

/** Design: Mixers (admins): create and edit mixers and their ticket classes, cancel, open the door. */
export default function MixersAdminPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
