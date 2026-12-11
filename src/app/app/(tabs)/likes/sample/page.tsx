import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import app from "@/content/app.json";
import { SampleLikes } from "./SampleLikes";

export const metadata: Metadata = { title: "Likes preview", robots: { index: false } };

async function Body({
  searchParams,
}: {
  searchParams: Promise<{ plus?: string; failed?: string }>;
}) {
  const { plus, failed } = await searchParams;
  return <SampleLikes plus={plus === "1"} failed={failed === "1"} />;
}

/** The Likes tab with made-up people (scenery photos): free (a count and blank shapes) or `?plus=1`.
 *  Nothing is saved. Hidden in production unless SHOW_DESIGN=1. */
export default function LikesPreviewPage({ searchParams }: PageProps<"/app/likes/sample">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const L = app.likes;
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <div>
        <h1 className="text-heading-l text-ink lg:text-display-l">{L.title}</h1>
        <p className="mt-1 text-body-m text-ink-muted">{L.body}</p>
      </div>
      <Suspense>
        <Body searchParams={searchParams} />
      </Suspense>
      <section aria-labelledby="matches-title" className="flex flex-col gap-2">
        <h2 id="matches-title" className="text-heading-m text-ink">
          {L.matchesTitle}
        </h2>
        <p className="text-body-m text-ink-muted">{L.emptyBody}</p>
      </section>
    </div>
  );
}
