import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleWhatsOn } from "./SampleWhatsOn";

export const metadata: Metadata = { title: "What's on preview", robots: { index: false } };

async function Body() {
  await connection();
  return <SampleWhatsOn now={new Date().toISOString()} />;
}

/** What's on with made-up events, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function EventsPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
