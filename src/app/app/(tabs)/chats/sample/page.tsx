import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChatList } from "@/components/chats/ChatList";
import { sampleChats } from "@/components/chats/sample";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Chats preview", robots: { index: false } };

async function List() {
  await connection();
  const now = new Date();
  return <ChatList chats={sampleChats(now)} now={now} />;
}

/** The Chats tab with made-up chats, for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function ChatsPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="text-heading-l text-ink lg:text-display-l">{app.chats.title}</h1>
      <Suspense>
        <List />
      </Suspense>
    </div>
  );
}
