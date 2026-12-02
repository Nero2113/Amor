import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ValuesForm } from "@/components/onboarding/ValuesForm";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import { loadMyValues, loadValues } from "@/lib/values/data";

const V = app.onboarding.steps.values;
export const metadata: Metadata = { title: V.title };

async function Body() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/sign-in?next=%2Fprofile%2Fvalues");
  const [questions, mine] = await Promise.all([loadValues(supabase), loadMyValues(supabase, uid)]);
  return <ValuesForm questions={questions} initial={mine} next="profile" />;
}

/** Change your values answers and dealbreakers (same form as onboarding). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[40rem] flex-1 flex-col gap-4 self-stretch lg:self-center">
      <h1 className="text-heading-l text-ink">{V.title}</h1>
      <p className="text-body-m text-ink-muted">{V.body}</p>
      <Suspense>
        <Body />
      </Suspense>
    </div>
  );
}
