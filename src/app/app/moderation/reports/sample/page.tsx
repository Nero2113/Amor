import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleReport } from "./SampleReport";

export const metadata: Metadata = { title: "Report preview", robots: { index: false } };

async function Body() {
  await connection();
  return <SampleReport now={new Date().toISOString()} />;
}

/** A made-up report for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function ReportPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
