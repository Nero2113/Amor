import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChatList } from "@/components/chats/ChatList";
import app from "@/content/app.json";
import { loadChats } from "@/lib/chats/data";
import type { ChatSummary } from "@/lib/chats/types";
import { createServerClient } from "@/lib/supabase/server";

const C = app.chats;
export const metadata: Metadata = { title: C.title };

async function Chats() {
  await connection();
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
  if (!chats.length)
    return (
      <div
        data-testid="chats-empty"
        className="mx-auto flex max-w-md flex-col items-center gap-3 pt-8 text-center"
      >
        <p className="-rotate-1 rounded-[3px] bg-[#FFE7B8] px-5 py-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
          <span className="block text-heading-s text-ink">{C.empty}</span>
          <span className="mt-1 block text-body-m text-ink-muted">{C.emptyBody}</span>
        </p>
      </div>
    );
  return <ChatList chats={chats} now={new Date()} />;
}

/** Design: Chats tab (scrapbook). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="text-heading-l text-ink lg:text-display-l">{C.title}</h1>
      <Suspense>
        <Chats />
      </Suspense>
    </div>
  );
}
