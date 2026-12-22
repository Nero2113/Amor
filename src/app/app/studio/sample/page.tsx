import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleStudio } from "./SampleStudio";

export const metadata: Metadata = { title: "Studio preview", robots: { index: false } };
const AS = ["applicant", "pending", "approved", "declined", "removed"] as const;

async function Body({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  await connection();
  const { as } = await searchParams;
  const state = AS.find((x) => x === as) ?? "applicant";
  return <SampleStudio key={state} now={new Date().toISOString()} as={state} />;
}

/** Organiser Studio with made-up events (?as=applicant|pending|approved|declined|removed), for
 *  design reviews. Nothing is saved. Hidden in production unless SHOW_DESIGN=1. */
export default function StudioPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string }>;
}) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
