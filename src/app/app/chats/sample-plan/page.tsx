import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SamplePlanChat } from "./SamplePlanChat";

export const metadata: Metadata = { title: "Plan a date preview", robots: { index: false } };

async function Thread() {
  await connection();
  return <SamplePlanChat now={new Date().toISOString()} />;
}

/** Planning a date from a chat, with made-up spots, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function PlanPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Thread />
    </Suspense>
  );
}
