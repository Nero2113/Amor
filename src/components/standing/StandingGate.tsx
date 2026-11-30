import { redirect, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { loadStanding } from "@/lib/moderation/data";
import { createServerClient } from "@/lib/supabase/server";
import { WarningNotice } from "./WarningNotice";

/** Banned members go to their ban screen, suspended ones to theirs; a warning shows once. */
export async function StandingGate() {
  await connection();
  let standing = null;
  try {
    standing = await loadStanding(await createServerClient());
  } catch (e) {
    unstable_rethrow(e);
    return null;
  }
  if (!standing) return null;
  if (standing.banned) redirect("/banned");
  if (standing.suspendedUntil) redirect("/suspended");
  return standing.warning ? <WarningNotice text={standing.warning} /> : null;
}
