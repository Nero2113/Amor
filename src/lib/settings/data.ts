import "server-only";
import type { createServerClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createServerClient>>;
export const NOTIFICATION_KEYS = [
  "matches",
  "messages",
  "expiry_warnings",
  "dates",
  "date_night",
  "mixers",
  "plus",
] as const;
export type NotificationKey = (typeof NOTIFICATION_KEYS)[number];

export type Settings = {
  status: "onboarding" | "active" | "paused" | "pending_deletion" | "banned" | null;
  /** When the account will be erased (14 days after asking), if deletion is pending. */
  erasesOn: string | null;
  notifications: Record<NotificationKey, boolean>;
  /** Blue ticks in chats (both ways). */
  readReceipts: boolean;
};

/** The signed-in member's settings, read as them. */
export async function loadSettings(supabase: Client, uid: string): Promise<Settings> {
  const [profile, prefs] = await Promise.all([
    supabase.rpc("my_profile").select("status, deletion_requested_at, read_receipts").maybeSingle(),
    supabase
      .from("notification_prefs")
      .select(NOTIFICATION_KEYS.join(", "))
      .eq("user_id", uid)
      .maybeSingle(),
  ]);
  if (profile.error) throw new Error(`settings: could not read profile (${profile.error.code})`);
  if (prefs.error) throw new Error(`settings: could not read notifications (${prefs.error.code})`);
  const asked = profile.data?.deletion_requested_at;
  const row = (prefs.data ?? {}) as Partial<Record<NotificationKey, boolean>>;
  return {
    status: (profile.data?.status as Settings["status"]) ?? null,
    readReceipts: (profile.data as { read_receipts?: boolean } | null)?.read_receipts ?? true,
    erasesOn: asked ? new Date(new Date(asked).getTime() + 14 * 86_400_000).toISOString() : null,
    // Everything is on until the member changes it.
    notifications: Object.fromEntries(NOTIFICATION_KEYS.map((k) => [k, row[k] ?? true])) as Record<
      NotificationKey,
      boolean
    >,
  };
}
