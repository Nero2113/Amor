import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Purchases } from "@/components/mixers/Purchases";
import { SAMPLE_PURCHASES } from "@/components/mixers/sample";

export const metadata: Metadata = { title: "Purchases preview", robots: { index: false } };

/** Purchases with made-up receipts, for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function PurchasesPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <Purchases purchases={SAMPLE_PURCHASES} />;
}
