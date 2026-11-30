import type { Metadata } from "next";
import { notFound } from "next/navigation";
import app from "@/content/app.json";
import { SampleTraits } from "./SampleTraits";

export const metadata: Metadata = { title: "About me preview", robots: { index: false } };

/** About me & My Type for design reviews. Hidden in production unless SHOW_DESIGN=1. */
export default function TraitsPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex w-full max-w-[44rem] flex-1 flex-col gap-4 self-stretch lg:self-center">
      <h1 className="text-heading-l text-ink">{app.traits.title}</h1>
      <p className="text-body-m text-ink-muted">{app.traits.lead}</p>
      <SampleTraits />
    </div>
  );
}
