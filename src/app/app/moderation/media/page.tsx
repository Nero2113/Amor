import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { MediaQueue } from "@/components/moderation/MediaQueue";
import app from "@/content/app.json";
import { decideMediaAction, mediaQueueAction } from "@/lib/moderation/media";

export const metadata: Metadata = { title: app.moderation.media.title, robots: { index: false } };

async function Body() {
  await connection();
  const items = await mediaQueueAction(); // not-found for anyone but staff
  return <MediaQueue initial={items} actions={{ decide: decideMediaAction }} />;
}

export default function Page() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
