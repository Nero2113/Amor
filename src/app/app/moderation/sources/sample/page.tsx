import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Sources } from "@/components/moderation/Sources";
import { toPeriod } from "@/lib/marketing/admin";

export const metadata: Metadata = { title: "Sign-up sources preview", robots: { index: false } };

const ago = (d: number) => new Date(Date.UTC(2026, 11, 24 - d, 12)).toISOString(); // fixed sample dates

async function Body({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const period = toPeriod((await searchParams).days);
  return (
    <Sources
      period={period}
      base="/moderation/sources/sample"
      rows={[
        { source: "tiktok-ep1", signups: 48, finished: 31, lastAt: ago(0) },
        { source: "creator-tolu", signups: 22, finished: 18, lastAt: ago(1) },
        { source: "instagram-detty-december", signups: 15, finished: 9, lastAt: ago(2) },
        { source: "campus-unilag-flyer", signups: 6, finished: 5, lastAt: ago(4) },
      ]}
    />
  );
}

/** Sign-up sources with sample data, for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
