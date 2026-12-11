import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleCities } from "./SampleCities";

export const metadata: Metadata = { title: "Cities preview", robots: { index: false } };

/** The staff Cities page with made-up numbers, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function CitiesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleCities />;
}
