import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MatchMomentSample } from "./MatchMomentSample";

export const metadata: Metadata = { title: "Match preview", robots: { index: false } };

/** The "It's a match" moment with scenery photos (no real people). Hidden in production
 *  unless SHOW_DESIGN=1. */
export default function MatchPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <MatchMomentSample />;
}
