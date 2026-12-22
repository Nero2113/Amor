"use server";

import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { notify } from "@/lib/push/notify";
import { mediaUrls } from "@/lib/studio/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import type { QueueItem } from "./media-types";

const M = app.moderation.media;
const P = app.push.organiser;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Staff only: posters and trailers waiting for a check (everyone else gets not-found). */
export async function mediaQueueAction(): Promise<QueueItem[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_media_queue");
  if (error) notFound();
  const rows = (data ?? []) as {
    id: string;
    event_name: string;
    organisation: string;
    kind: "poster" | "trailer";
    storage_path: string;
    starts_at: string;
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
    eventName: r.event_name,
    organisation: r.organisation,
    kind: r.kind,
    url: urls[r.storage_path] ?? null,
    startsAt: r.starts_at,
  }));
}

export async function decideMediaAction(
  id: string,
  approve: boolean,
  reason: string,
): Promise<{ ok?: true; gone?: true; error?: string }> {
  if (!UUID.test(id)) return { error: M.failed };
  if (!approve && !reason.trim()) return { error: M.needReason };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_decide_media", {
    p_id: id,
    p_approve: approve,
    p_reason: approve ? null : reason.trim(),
  });
  if (error?.code === "P0002") return { gone: true };
  if (error) return { error: M.failed };
  const row = ((data ?? []) as { organiser: string; event_name: string; kind: string }[])[0];
  if (row) {
    const kind =
      row.kind === "poster"
        ? app.studio.chips.poster.toLowerCase()
        : app.studio.chips.trailer.toLowerCase();
    const title = (approve ? P.mediaApprovedTitle : P.mediaDeclinedTitle)
      .replace("{kind}", kind)
      .replace("{event}", row.event_name);
    await notify(row.organiser, "event_media", {
      title,
      body: approve ? "" : reason.trim(),
      url: "/studio",
    });
  }
  return { ok: true };
}
