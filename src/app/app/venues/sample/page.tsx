import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleVenues } from "./SampleVenues";

export const metadata: Metadata = { title: "Venues preview", robots: { index: false } };

/** The venue admin with made-up spots, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function VenuesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleVenues />;
}
