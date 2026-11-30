import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleThread } from "./SampleThread";

export const metadata: Metadata = { title: "Chat preview", robots: { index: false } };

async function Thread() {
  await connection();
  return <SampleThread now={new Date().toISOString()} />;
}

/** A chat with made-up messages, for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function ChatPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Thread />
    </Suspense>
  );
}
