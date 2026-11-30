"use client";

import { ReportView } from "@/components/moderation/ReportView";
import { sampleReport } from "@/components/moderation/sample";
import app from "@/content/app.json";

/** Design preview: deciding works on screen; nothing is saved. */
export function SampleReport({ now }: { now: string }) {
  return (
    <ReportView
      report={sampleReport(new Date(now))}
      act={async (_p, form) =>
        String(form.get("reason") ?? "").trim() ? { done: true } : { error: app.moderation.needWhy }
      }
    />
  );
}
