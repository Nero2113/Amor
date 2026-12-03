import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleOrganisers } from "./SampleOrganisers";

export const metadata: Metadata = { title: "Organisers preview", robots: { index: false } };

/** Organiser approvals with made-up applicants, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function OrganisersPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleOrganisers />;
}
