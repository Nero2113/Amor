import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChatThread } from "@/components/chats/ChatThread";
import app from "@/content/app.json";
import { loadIdeas, loadThread } from "@/lib/chats/data";
import { loadDatePlan } from "@/lib/dates/data";
import type { DatePlan } from "@/lib/dates/types";
import { createServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const metadata: Metadata = { title: app.chats.title, robots: { index: false } };

/** One chat, read as the viewer: row security decides; anyone outside the match gets not-found. */
async function Thread({ params }: { params: Promise<{ match: string }> }) {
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
  let plan: DatePlan | null = null;
  let daytimeFirst = false;
  try {
    const [p, { data: late }] = await Promise.all([
      loadDatePlan(supabase, match),
      supabase
        .from("profile_tastes")
        .select("user_id")
        .in("user_id", [me, thread.person.id ?? me])
        .eq("taste_id", "late-nights")
        .eq("kind", "hate"),
    ]);
    plan = p;
    daytimeFirst = (late ?? []).length > 0;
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
    />
  );
}

export default function Page({ params }: PageProps<"/app/chats/[match]">) {
  return (
    <Suspense>
      <Thread params={params} />
    </Suspense>
  );
}
