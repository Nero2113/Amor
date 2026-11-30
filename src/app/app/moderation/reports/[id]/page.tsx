import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ReportView } from "@/components/moderation/ReportView";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { isStaff, loadReport } from "@/lib/moderation/data";
import { createServerClient } from "@/lib/supabase/server";

const M = app.moderation;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const metadata: Metadata = { title: M.title, robots: { index: false } };

async function Report({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createServerClient();
  if (!UUID.test(id) || !(await isStaff(supabase))) notFound();
  const r = await loadReport(supabase, id);
  if (!r) notFound();
  if ("conflict" in r)
    return (
      <p role="alert" className="text-body-m text-ink">
        {M.conflict}
      </p>
    );
  return <ReportView report={r.report} />;
}

export default function Page({ params }: PageProps<"/app/moderation/reports/[id]">) {
  return (
    <>
      <Button href="/moderation" variant="ghost" className="self-start">
        {M.back}
      </Button>
      <Suspense>
        <Report params={params} />
      </Suspense>
    </>
  );
}
