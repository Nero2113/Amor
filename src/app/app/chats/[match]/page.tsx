import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import app from "@/content/app.json";
import { NO_PLUS, loadPlus } from "@/lib/plus/data";
import { loadChatExtras, loadIdeas, loadTheirPrompts, loadThread } from "@/lib/chats/data";
import { loadDatePlan } from "@/lib/dates/data";
import type { DatePlan } from "@/lib/dates/types";
import { createServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const metadata: Metadata = { title: app.chats.title, robots: { index: false } };

/** One chat, read as the viewer: row security decides; anyone outside the match gets not-found. */
async function Thread({
  params,
  searchParams,
}: {
  params: Promise<{ match: string }>;
  searchParams: Promise<{ plan?: string; start?: string }>;
}) {
  const q = await searchParams;
  const openPlan = q.plan === "1";
  const startWithPrompts = q.start === "1";
  await connection();
  const { match } = await params;
  if (!UUID.test(match)) notFound();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  if (!me) notFound();
  let thread = null;
  try {
    thread = await loadThread(supabase, me, match);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  if (!thread) notFound();
  let ideas: string[] = [];
  if (!thread.messages.length && thread.person.id) {
    try {
      ideas = await loadIdeas(supabase, me, thread.person.id);
    } catch (e) {
      unstable_rethrow(e);
      console.error(e); // no suggestions is fine
    }
  }
  // Their prompts (to reply to one), and the reactions and ticks already on this chat.
  const [prompts, extras] = await Promise.all([
    thread.person.id && !thread.person.deleted
      ? loadTheirPrompts(supabase, thread.person.id).catch(() => [])
      : Promise.resolve([]),
    loadChatExtras(supabase, match, me).catch(() => undefined),
  ]);
  // A new match's clock: deadline, whether it was already extended, and whether I have Plus.
  let clock: { expiresAt: string; extended: boolean; plus: boolean } | undefined;
  if (thread.expiresAt && !thread.messages.length) {
    const [row, plus] = await Promise.all([
      supabase.from("matches").select("extra_time").eq("id", match).maybeSingle(),
      loadPlus(supabase).catch(() => NO_PLUS),
    ]);
    const extra = (row.data as { extra_time?: string } | null)?.extra_time ?? "00:00:00";
    clock = { expiresAt: thread.expiresAt, extended: !/^0+(:0+)*$/.test(extra), plus: plus.active };
  }
  let plan: DatePlan | null = null;
  let daytimeFirst = false;
  let apart = false;
  let areas: { name: string; lat: number; lng: number }[] = [];
  try {
    const [p, { data: late }, { data: differ }] = await Promise.all([
      loadDatePlan(supabase, match),
      supabase
        .from("profile_tastes")
        .select("user_id")
        .in("user_id", [me, thread.person.id ?? me])
        .eq("taste_id", "late-nights")
        .eq("kind", "hate"),
      supabase.rpc("plan_date_cities_differ", { p_match: match }),
    ]);
    plan = p;
    apart = differ === true;
    daytimeFirst = (late ?? []).length > 0;
    // Both neighbourhoods (already shown on each other's cards), for the date-spot map.
    const { data: homes } = await supabase
      .from("profiles")
      .select("area_id")
      .in("id", [me, thread.person.id ?? me]);
    const ids = [
      ...new Set((homes ?? []).map((h: { area_id: number | null }) => h.area_id).filter(Boolean)),
    ];
    if (ids.length) {
      const { data: rows } = await supabase.from("areas").select("name, lat, lng").in("id", ids);
      areas = (rows ?? []).map((a: { name: string; lat: number; lng: number }) => ({
        name: a.name,
        lat: Number(a.lat),
        lng: Number(a.lng),
      }));
    }
  } catch (e) {
    unstable_rethrow(e);
    console.error(e); // the chat still works without the date card
  }
  return (
    <ChatThread
      matchId={match}
      person={thread.person}
      initial={thread.messages}
      ideas={ideas}
      now={new Date().toISOString()}
      plan={plan}
      daytimeFirst={daytimeFirst}
      areas={areas}
      apart={apart}
      openPlan={openPlan}
      prompts={prompts}
      startWithPrompts={startWithPrompts}
      clock={clock}
      initialExtras={extras}
    />
  );
}

export default function Page({ params, searchParams }: PageProps<"/app/chats/[match]">) {
  return (
    <Suspense>
      <Thread
        params={params}
        searchParams={searchParams as Promise<{ plan?: string; start?: string }>}
      />
    </Suspense>
  );
}
