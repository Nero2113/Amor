import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TastesForm } from "@/components/onboarding/TastesForm";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import { loadPicks, loadTastes } from "@/lib/tastes/data";

const T = app.onboarding.steps.tastes;
export const metadata: Metadata = { title: T.title };

async function Body() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fprofile%2Ftastes");
  const [tastes, picks] = await Promise.all([loadTastes(supabase, uid), loadPicks(supabase, uid)]);
  return <TastesForm tastes={tastes} initial={picks} next="profile" />;
}

/** Change what you love and can't stand (same picker as onboarding). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[40rem] flex-1 flex-col gap-4 self-stretch lg:self-center">
      <h1 className="text-heading-l text-ink">{T.title}</h1>
      <p className="text-body-m text-ink-muted">{T.body}</p>
      <Suspense>
        <Body />
      </Suspense>
    </div>
  );
}
