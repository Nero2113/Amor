import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleThread } from "../sample-chat/SampleThread";

export const metadata: Metadata = { title: "Quiet chat preview", robots: { index: false } };

async function Thread() {
  await connection();
  return <SampleThread now={new Date().toISOString()} quiet />;
}

/** A chat nobody has written in for two days, with its game card, for design reviews.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function QuietChatPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Thread />
    </Suspense>
  );
}
