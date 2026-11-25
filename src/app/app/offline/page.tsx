import type { Metadata } from "next";
import { RetryButton } from "@/components/app/RetryButton";
import { EmptyState } from "@/components/ui/EmptyState";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Offline" };

/** Design: "Offline — Mobile 390" / "Offline — Desktop 1440". Served by the service worker when there's no connection. */
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-app px-6 py-12">
      <EmptyState title={app.offline.title} body={app.offline.body} />
      <RetryButton label={app.offline.retry} />
    </main>
  );
}
