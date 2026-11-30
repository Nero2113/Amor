"use server";

import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import type { ModState } from "./types";

const M = app.moderation;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Warn, suspend, ban or dismiss (the database checks staff, conflicts and the rules). */
export async function modAct(_prev: ModState, form: FormData): Promise<ModState> {
  const report = String(form.get("report") ?? "");
  const action = String(form.get("action") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const days = Number(form.get("days") ?? 0) || null;
  if (!UUID.test(report)) return { error: M.failed };
  if (!reason) return { error: M.needWhy };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("mod_act", {
    p_report: report,
    p_action: action,
    p_reason: reason,
    p_days: action === "suspend" ? days : null,
  });
  if (error) {
    if (error.code === "P0003") return { error: M.conflict };
    console.error(`moderation: action failed (${error.code})`);
    return { error: M.failed };
  }
  return { done: true };
}

export async function decideAppeal(_prev: ModState, form: FormData): Promise<ModState> {
  const appeal = String(form.get("appeal") ?? "");
  const decision = String(form.get("decision") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  if (!UUID.test(appeal)) return { error: M.failed };
  if (!reason) return { error: M.needWhy };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("mod_decide_appeal", {
    p_appeal: appeal,
    p_decision: decision,
    p_reason: reason,
  });
  if (error) {
    if (error.code === "P0003") return { error: M.yourBan };
    console.error(`moderation: appeal decision failed (${error.code})`);
    return { error: M.failed };
  }
  return { done: true };
}

/** A banned member's one written appeal. */
export async function appealBan(_prev: ModState, form: FormData): Promise<ModState> {
  const S = app.standing;
  const body = String(form.get("body") ?? "").trim();
  if (body.length < 20) return { error: S.appealShort };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("appeal_ban", { body: body.slice(0, 2000) });
  if (error) return { error: error.code === "23505" ? S.appealUsed : M.failed };
  return { done: true };
}

export async function ackWarning(): Promise<void> {
  const supabase = await createServerClient();
  await supabase.rpc("ack_warning");
}
