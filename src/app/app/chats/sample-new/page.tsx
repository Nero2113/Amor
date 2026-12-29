import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { SampleNewChat } from "./SampleNewChat";

export const metadata: Metadata = { title: "New chat preview", robots: { index: false } };

/** A brand-new match's chat (made-up person), with suggested openers. Hidden in production
 *  unless SHOW_DESIGN=1. */
async function Body({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; plus?: string }>;
}) {
  const { start, plus } = await searchParams;
  await connection(); // "now" for the 72-hour clock is per request
  // After awaiting the request: a real "now" for the 72-hour clock.
  return <SampleNewChat start={start === "1"} plus={plus === "1"} now={new Date().toISOString()} />;
}

export default function NewChatPreviewPage({ searchParams }: PageProps<"/app/chats/sample-new">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body searchParams={searchParams as Promise<{ start?: string; plus?: string }>} />
    </Suspense>
  );
}
