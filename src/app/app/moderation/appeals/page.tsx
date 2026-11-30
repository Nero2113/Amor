import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppealsList } from "@/components/moderation/AppealsList";
import app from "@/content/app.json";
import { isStaff, loadAppeals } from "@/lib/moderation/data";
import { createServerClient } from "@/lib/supabase/server";

const M = app.moderation;
export const metadata: Metadata = { title: M.appeals, robots: { index: false } };

async function Appeals() {
  await connection();
  const supabase = await createServerClient();
  if (!(await isStaff(supabase))) notFound();
  return <AppealsList appeals={await loadAppeals(supabase)} />;
}

export default function Page() {
  return (
    <>
      <h1 className="text-heading-l text-ink">{M.appeals}</h1>
      <Suspense>
        <Appeals />
      </Suspense>
    </>
  );
}
