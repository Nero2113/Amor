import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleDateChat } from "./SampleDateChat";

export const metadata: Metadata = { title: "Date card preview", robots: { index: false } };

async function Thread() {
  await connection();
  return <SampleDateChat now={new Date().toISOString()} />;
}

/** A date Chioma proposed (pick a time to set it), and "Home safe?", for design reviews. Nothing
 *  is saved. Hidden in production unless SHOW_DESIGN=1. */
export default function DatePreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Thread />
    </Suspense>
  );
}
