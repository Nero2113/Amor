import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleMoves } from "./SampleMoves";

export const metadata: Metadata = { title: "Moves preview", robots: { index: false } };

/** The staff Moves page with made-up requests, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function MovesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleMoves />;
}
