import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ModQueue } from "@/components/moderation/ModQueue";
import app from "@/content/app.json";
import { isStaff, loadQueue } from "@/lib/moderation/data";
import { createServerClient } from "@/lib/supabase/server";

const M = app.moderation;
export const metadata: Metadata = { title: M.title, robots: { index: false } };

async function Queue() {
  await connection();
  const supabase = await createServerClient();
  if (!(await isStaff(supabase))) notFound();
  return <ModQueue items={await loadQueue(supabase)} now={new Date()} />;
}

/** Design: moderation queue (staff only; everyone else gets not-found). */
export default function Page() {
  return (
    <>
      <h1 className="text-heading-l text-ink">{M.queue}</h1>
      <Suspense>
        <Queue />
      </Suspense>
    </>
  );
}
