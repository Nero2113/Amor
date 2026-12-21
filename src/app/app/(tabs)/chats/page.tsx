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

async function Chats({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  await connection();
  const { plan } = await searchParams;
  const hint = plan === "1" && (
    <p
      role="status"
      className="-rotate-[0.4deg] rounded-[3px] bg-[#FFD9CC] px-3 py-2 text-label-m text-ink"
    >
      {app.discover.plans.chatsHint}
    </p>
  );
  let chats: ChatSummary[] | null = null;
  try {
    chats = await loadChats(await createServerClient());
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
        {hint}
        {kept}
        <EmptyState title={tab.label} body={tab.body} />
      </>
    );
  return (
    <>
      <h1 className="text-heading-l text-ink lg:text-display-l">{C.title}</h1>
      {hint}
      {kept}
      <ChatList chats={chats} now={new Date()} />
    </>
  );
}

/** Design: Chats tab (scrapbook). */
export default function Page({ searchParams }: PageProps<"/app/chats">) {
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <Suspense>
        <Chats searchParams={searchParams as Promise<{ plan?: string }>} />
      </Suspense>
    </div>
  );
}
