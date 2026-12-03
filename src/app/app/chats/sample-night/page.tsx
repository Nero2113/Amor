import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SampleNewChat } from "../sample-new/SampleNewChat";
import { SampleThread } from "../sample-chat/SampleThread";

export const metadata: Metadata = { title: "Date night chat preview", robots: { index: false } };

/** Friday 11 Dec 2026, 8pm in Lagos: date night, Foodie Friday. */
const FRIDAY_NIGHT = "2026-12-11T19:00:00.000Z";

async function Thread({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { new: fresh } = await searchParams;
  return fresh ? <SampleNewChat now={FRIDAY_NIGHT} /> : <SampleThread now={FRIDAY_NIGHT} />;
}

/** A chat on Friday date night with that week's themed game (`?new=1`: a new match, which keeps
 *  its openers). Hidden in production unless SHOW_DESIGN=1. */
export default function NightChatPreviewPage({
  searchParams,
}: PageProps<"/app/chats/sample-night">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Thread searchParams={searchParams} />
    </Suspense>
  );
}
