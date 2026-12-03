import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleCheckIn } from "./SampleCheckIn";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Check-in preview", robots: { index: false } };

async function Body({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  await connection();
  const { code } = await searchParams;
  return <SampleCheckIn code={typeof code === "string" ? code : ""} />;
}

/** Check-in with a stand-in (K7MQ3P works), for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function CheckInPreviewPage({ searchParams }: PageProps<"/app/check-in/sample">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex w-full max-w-[28rem] flex-col gap-4">
      <h1 className="text-heading-l text-ink">{app.events.checkInTitle}</h1>
      <Suspense>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
