import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ModQueue } from "@/components/moderation/ModQueue";
import { sampleQueue } from "@/components/moderation/sample";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Moderation preview", robots: { index: false } };

async function Queue() {
  await connection();
  const now = new Date();
  return <ModQueue items={sampleQueue(now)} now={now} />;
}

/** The queue with made-up reports, for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function ModerationPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <>
      <h1 className="text-heading-l text-ink">{app.moderation.queue}</h1>
      <Suspense>
        <Queue />
      </Suspense>
    </>
  );
}
