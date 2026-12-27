import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TraitsForm } from "@/components/traits/TraitsForm";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import { loadTastes } from "@/lib/tastes/data";
import { loadMyTraits } from "@/lib/traits/data";

const T = app.traits;
export const metadata: Metadata = { title: T.title };

async function Body({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await connection();
  const { from } = await searchParams;
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fprofile%2Ftraits");
  const [initial, tastes] = await Promise.all([
    loadMyTraits(supabase, uid),
    loadTastes(supabase, uid),
  ]);
  return (
    <TraitsForm
      initial={initial}
      tastes={tastes}
      done={from === "discover" ? "/discover" : "/profile"}
    />
  );
}

/** About me & My Type (optional). */
export default function Page({ searchParams }: PageProps<"/app/profile/traits">) {
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-4 self-stretch lg:self-center">
      <h1 className="text-heading-l text-ink">{T.title}</h1>
      <p className="text-body-m text-ink-muted">{T.lead}</p>
      <Suspense>
        <Body searchParams={searchParams as Promise<{ from?: string }>} />
      </Suspense>
    </div>
  );
}
