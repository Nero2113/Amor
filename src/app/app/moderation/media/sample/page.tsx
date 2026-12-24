import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleMediaQueue } from "./SampleMediaQueue";

export const metadata: Metadata = { title: "Event media preview", robots: { index: false } };

/** The staff Event media page with made-up items, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function MediaPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleMediaQueue />;
}
