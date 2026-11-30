import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleNewChat } from "./SampleNewChat";

export const metadata: Metadata = { title: "New chat preview", robots: { index: false } };

/** A brand-new match's chat (made-up person), with suggested openers. Hidden in production
 *  unless SHOW_DESIGN=1. */
export default function NewChatPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleNewChat />;
}
