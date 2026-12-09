import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Moves } from "@/components/moderation/Moves";
import app from "@/content/app.json";
import { adminMovesAction, decideMoveAction } from "@/lib/cities/moves";

export const metadata: Metadata = { title: app.moderation.moves.title, robots: { index: false } };

async function Body() {
  await connection();
  const moves = await adminMovesAction(); // not-found for anyone but staff
  return <Moves initial={moves} actions={{ decide: decideMoveAction }} />;
}

export default function Page() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
