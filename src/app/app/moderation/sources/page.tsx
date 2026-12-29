import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Sources } from "@/components/moderation/Sources";
import app from "@/content/app.json";
import { loadSources, toPeriod } from "@/lib/marketing/admin";

export const metadata: Metadata = { title: app.moderation.sources.title, robots: { index: false } };

async function Body({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await connection();
  const period = toPeriod((await searchParams).days);
  return <Sources rows={await loadSources(period)} period={period} base="/moderation/sources" />;
}

/** Admins only: sign-ups per tagged link (?from=). */
export default function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  return (
    <Suspense>
      <Body searchParams={searchParams} />
    </Suspense>
  );
}
