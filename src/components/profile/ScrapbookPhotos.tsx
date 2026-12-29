"use client";

import { useState } from "react";
import { Clip } from "@/components/photos/Clip";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { PhotoViewer } from "@/components/photos/PhotoViewer";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Crop } from "@/lib/photos/crop";

export type ScrapbookPhoto = {
  src?: string;
  width?: number;
  height?: number;
  crop?: Crop;
  /** A short clip plays in its frame (muted, with a sound button) instead of opening full screen. */
  kind?: "photo" | "video";
};

const POLAROIDS = [
  "left-[2%] top-4 w-[48%] h-[11.5rem] rotate-[-6deg]",
  "left-[44%] top-0 w-[40%] h-[9.5rem] rotate-[5deg]",
  "left-[60%] top-[6.5rem] w-[36%] h-[6.5rem] rotate-[-3deg]",
];
const SUNSETS = [
  "bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]",
  "bg-[linear-gradient(170deg,#FFB547,#FF6B4A_55%,#6B1D2F)]",
  "bg-[linear-gradient(200deg,#FFD9CC,#E0482B)]",
];
const fill = (s: string, vars: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");

/** The taped polaroids at the top of a scrapbook. Tap a photo to see it full screen. */
export function ScrapbookPhotos({
  photos,
  labels,
  invite = true,
}: {
  photos: ScrapbookPhoto[];
  /** Your own scrapbook invites you to add photos; someone else's just shows blank frames. */
  invite?: boolean;
  /** Accessible names for the 3 polaroids. */
  labels: string[];
}) {
  const label = (i: number) => labels[i] ?? "";
  const [open, setOpen] = useState<number | null>(null);
  const viewable = photos.flatMap((p, i) =>
    p.src && p.kind !== "video" ? [{ src: p.src, alt: label(i), index: i }] : [],
  );
  return (
    <>
      {[0, 1, 2].map((i) => {
        const photo = photos[i];
        const v = viewable.findIndex((p) => p.index === i);
        return (
          <div
            key={i}
            data-testid="polaroid"
            className={cn(
              "absolute animate-drop-in rounded-sm bg-surface p-1.5 pb-5 shadow-[0_3px_10px_rgba(46,10,20,0.18)]",
              "before:absolute before:-top-2 before:left-1/2 before:z-10 before:h-3.5 before:w-10 before:-translate-x-1/2 before:rotate-[-4deg] before:bg-highlight/75",
              POLAROIDS[i],
            )}
            style={{ animationDelay: `${i * 140}ms` }}
          >
            {photo ? (
              <div className="relative size-full overflow-hidden rounded-[2px]">
                {photo.src && photo.kind === "video" ? (
                  <Clip src={photo.src} label={label(i)} sound />
                ) : photo.src ? (
                  <>
                    {photo.width && photo.height && photo.crop ? (
                      <CroppedPhoto
                        src={photo.src}
                        alt={label(i)}
                        width={photo.width}
                        height={photo.height}
                        crop={photo.crop}
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- sample photos
                      <img
                        src={photo.src}
                        alt={label(i)}
                        // Any photo shape fills the frame: cropped to cover, never stretched.
                        className="size-full object-cover object-[50%_35%]"
                      />
                    )}
                    <button
                      type="button"
                      aria-label={fill(app.photos.viewer.open, { name: label(i) })}
                      onClick={() => setOpen(v)}
                      className="absolute inset-0 cursor-zoom-in"
                    />
                  </>
                ) : (
                  <div role="img" aria-label={label(i)} className={cn("size-full", SUNSETS[i])} />
                )}
              </div>
            ) : (
              <div className="flex size-full items-center justify-center rounded-[2px] border-2 border-dashed border-line text-label-s text-ink-muted">
                {invite ? (i === 0 ? app.profile.addPhotos : "+") : null}
              </div>
            )}
          </div>
        );
      })}
      <PhotoViewer photos={viewable} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </>
  );
}
