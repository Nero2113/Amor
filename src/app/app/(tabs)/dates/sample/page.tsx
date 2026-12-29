import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DatesTab } from "@/components/dates/DatesTab";
import { sampleProposal } from "@/components/dates/sample";
import { SampleWhatsOn } from "../../events/sample/SampleWhatsOn";

export const metadata: Metadata = { title: "Dates preview", robots: { index: false } };

async function Body() {
  await connection();
  const now = new Date().toISOString();
  return (
    <DatesTab
      dates={[{ matchId: "sample-date", plan: sampleProposal(now, "Chioma") }]}
      matches={[{ matchId: "sample-chat", name: "Tolu", photoUrl: "/samples/lagoon-wide.jpg" }]}
      mixers={<SampleWhatsOn now={now} embedded />}
      chatHref={(id) => `/chats/${id}`}
    />
  );
}

/** The Dates tab with made-up dates, matches and events, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function DatesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
