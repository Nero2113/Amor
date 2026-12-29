import type { Metadata } from "next";
import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { SampleConsentUpdate } from "./SampleConsentUpdate";

export const metadata: Metadata = { title: app.consentUpdate.title, robots: { index: false } };

/** Design preview of the one-time sensitive-data consent card (nothing is saved).
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <main className="bg-doodle-light flex min-h-dvh flex-col bg-app px-4 pt-6 pb-8">
      <SampleConsentUpdate />
    </main>
  );
}
