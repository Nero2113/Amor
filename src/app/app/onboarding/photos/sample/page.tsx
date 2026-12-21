import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { PhotoBoard } from "@/components/photos/PhotoBoard";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Photos preview", robots: { index: false } };

/** The photos step with sample scenery photos in frames 1 and 2 and a sunset clip in frame 4 (no real people), for design reviews and the
 *  prototype. Hidden in production unless SHOW_DESIGN=1. Buttons don't save anything here. */
export default function PhotosPreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  const P = app.onboarding.steps.photos;
  return (
    <StepFrame step="photos" title={P.title} lead={P.body}>
      <PhotoBoard
        initial={[
          {
            id: "00000000-0000-4000-8000-000000000001",
            position: 1,
            kind: "photo",
            url: "/samples/lagoon-wide.jpg",
            width: 1600,
            height: 900,
            crop: { x: 0.5, y: 0.5, zoom: 1 },
          },
          {
            id: "00000000-0000-4000-8000-000000000002",
            position: 2,
            kind: "photo",
            url: "/samples/palm-tall.jpg",
            width: 800,
            height: 1400,
            crop: { x: 0.5, y: 0.35, zoom: 1 },
          },
          {
            id: "00000000-0000-4000-8000-000000000003",
            position: 4,
            kind: "video",
            url: "/samples/clip-sunset.mp4",
            width: 360,
            height: 640,
            crop: { x: 0.5, y: 0.5, zoom: 1 },
          },
        ]}
      />
    </StepFrame>
  );
}
