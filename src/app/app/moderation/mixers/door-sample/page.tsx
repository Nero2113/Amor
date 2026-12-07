import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SampleDoor } from "./SampleDoor";

export const metadata: Metadata = { title: "Door preview", robots: { index: false } };

/** The door with made-up ticket holders, for design reviews. Nothing is saved.
 *  Hidden in production unless SHOW_DESIGN=1. */
export default function DoorPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return <SampleDoor />;
}
