import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChatList } from "@/components/chats/ChatList";
import { KeptDates } from "@/components/dates/KeptDates";
import { EmptyState } from "@/components/ui/EmptyState";
import { NAV_ITEMS } from "@/components/ui/nav-items";
import app from "@/content/app.json";
import { loadChats } from "@/lib/chats/data";
import type { ChatSummary } from "@/lib/chats/types";
import { createServerClient } from "@/lib/supabase/server";

const C = app.chats;
const tab = NAV_ITEMS.find((t) => t.href === "/chats")!;
export const metadata: Metadata = { title: C.title };

async function Chats() {
  await connection();
  let chats: ChatSummary[] | null = null;
  try {
    const supabase = await createServerClient();
    chats = await loadChats(supabase);
    // Opening the chat list means their messages reached this phone: ✓✓ delivered for the sender.
    await Promise.all(
      chats.map((c) => supabase.rpc("mark_chat", { p_match: c.matchId, p_read: false })),
    ).catch(() => {});
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  if (!chats)
    return (
      <p role="alert" className="text-body-m text-ink-muted">
        {C.loadFailed}
      </p>
    );
  const kept = (
    <Suspense>
      <KeptDates />
    </Suspense>
  );
  if (!chats.length)
    return (
      <>
        {kept}
        <EmptyState title={tab.label} body={tab.body} />
      </>
    );
  return (
    <>
      <h1 className="text-heading-l text-ink lg:text-display-l">{C.title}</h1>
      {kept}
      <ChatList chats={chats} now={new Date()} />
    </>
  );
}

/** Design: Chats tab (scrapbook). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <Suspense>
        <Chats />
      </Suspense>
    </div>
  );
}
