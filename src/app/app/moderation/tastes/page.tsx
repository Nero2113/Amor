import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { OwnTastes } from "@/components/moderation/OwnTastes";
import app from "@/content/app.json";
import { loadOwnTastesForReview, reviewOwnTasteAction } from "@/lib/tastes/review";

export const metadata: Metadata = { title: app.moderation.tastes.title, robots: { index: false } };

async function Body() {
  await connection();
  const rows = await loadOwnTastesForReview(); // not-found for anyone but staff
  return <OwnTastes initial={rows} review={reviewOwnTasteAction} />;
}

/** Moderators and admins: members' own loves and can't-stands. */
export default function Page() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
