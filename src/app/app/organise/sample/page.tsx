import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleOrganise } from "./SampleOrganise";

export const metadata: Metadata = { title: "Organise preview", robots: { index: false } };

async function Body() {
  await connection();
  return <SampleOrganise now={new Date().toISOString()} />;
}

/** The organiser area with made-up events, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function OrganisePreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex min-h-dvh flex-col bg-app px-4 py-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-6">
        <Suspense>
          <Body />
        </Suspense>
      </div>
    </div>
  );
}
