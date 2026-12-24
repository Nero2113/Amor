import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import app from "@/content/app.json";
import { SamplePushPrompt } from "./SamplePushPrompt";

export const metadata: Metadata = { title: app.pushPrompt.title, robots: { index: false } };

async function Body({ searchParams }: { searchParams: Promise<{ iphone?: string }> }) {
  const { iphone } = await searchParams;
  return <SamplePushPrompt iphone={iphone === "1"} />;
}

/** Design preview of the "Allow notifications" card (stand-ins: nothing is subscribed).
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function Page({ searchParams }: { searchParams: Promise<{ iphone?: string }> }) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <main className="bg-doodle-light flex min-h-dvh flex-col bg-app px-4 pt-6 pb-8">
      <Suspense>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
