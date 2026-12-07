import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SampleMixerAdmin } from "./SampleMixerAdmin";

export const metadata: Metadata = { title: "Mixers preview", robots: { index: false } };

async function Body() {
  await connection();
  return <SampleMixerAdmin now={new Date().toISOString()} />;
}

/** The staff mixer editor with made-up mixers, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function MixersAdminPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
