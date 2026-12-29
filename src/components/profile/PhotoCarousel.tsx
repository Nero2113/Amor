"use client";

import { Clip } from "@/components/photos/Clip";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

const V = app.photos.viewer;
const fill = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const SUNSET = "bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]";

/**
 * Design: full profile photos. One big photo at a time, the whole picture (never cropped),
 * with < > buttons, dots and "Photo 2 of 4"; swipe on touch, ← / → while it's on top.
 * Tapping a photo opens it edge to edge (`onOpen`).
 */
export function PhotoCarousel({
  photos,
  name,
  onOpen,
}: {
  photos: { src: string; alt: string; kind?: "photo" | "video" }[];
  name: string;
  onOpen: (index: number) => void;
}) {
  const [i, setI] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; id: number } | null>(null);
  /** The last press was a swipe, not a tap: don't open the photo. */
  const swiped = useRef(false);
  const many = photos.length > 1;
  const go = (n: number) => setI(Math.max(0, Math.min(photos.length - 1, n)));

  // ← / → flip photos while this is the top-most dialog's content (not under the photo viewer).
  useEffect(() => {
    if (!many) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = root.current;
      const dialogs = document.querySelectorAll("dialog[open]");
      const topDialog = dialogs[dialogs.length - 1];
      if (!el || (topDialog && !topDialog.contains(el))) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      e.preventDefault();
      setI((n) => Math.max(0, Math.min(photos.length - 1, n + (e.key === "ArrowLeft" ? -1 : 1))));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [many, photos.length]);

  const down = (e: PointerEvent) => (start.current = { x: e.clientX, id: e.pointerId });
  const up = (e: PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    swiped.current = Math.abs(dx) > 10;
    if (Math.abs(dx) > 40 && many) go(i + (dx < 0 ? 1 : -1));
  };

  const photo = photos[i];
  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={fill(V.photos, { name })}
      className="flex w-full flex-col gap-3"
    >
      <div
        className={cn(
          "relative aspect-[4/5] w-full touch-pan-y overflow-hidden rounded-[4px] bg-[#2E0A14] shadow-[0_6px_18px_rgba(46,10,20,0.2)]",
          !photo && SUNSET,
        )}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={() => (start.current = null)}
      >
        {photo?.kind === "video" && (
          <Clip key={photo.src} src={photo.src} label={photo.alt} sound />
        )}
        {photo && photo.kind !== "video" && (
          <button
            type="button"
            onClick={() => {
              if (swiped.current) swiped.current = false;
              else onOpen(i);
            }}
            aria-label={fill(V.open, { name: photo.alt })}
            className="absolute inset-0 cursor-zoom-in focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-focus"
          >
            {/* The same photo, blurred, fills the frame behind the whole picture. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- signed, private URLs */}
            <img
              src={photo.src}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- signed, private URLs */}
            <img
              key={photo.src}
              src={photo.src}
              alt={photo.alt}
              draggable={false}
              className="relative size-full object-contain"
            />
          </button>
        )}
        {many && (
          <>
            <button
              type="button"
              aria-label={V.prev}
              aria-disabled={i === 0}
              onClick={() => go(i - 1)}
              className="absolute top-1/2 left-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-heading-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.25)] aria-disabled:cursor-default aria-disabled:opacity-40"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label={V.next}
              aria-disabled={i === photos.length - 1}
              onClick={() => go(i + 1)}
              className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-heading-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.25)] aria-disabled:cursor-default aria-disabled:opacity-40"
            >
              ›
            </button>
          </>
        )}
      </div>
      {many && (
        <div className="flex items-center justify-between gap-3 px-1">
          <div aria-hidden="true" className="flex gap-1.5">
            {photos.map((p, n) => (
              <span
                key={p.src}
                className={cn(
                  "h-2 rounded-full transition-all",
                  n === i ? "w-5 bg-accent" : "w-2 bg-line-strong",
                )}
              />
            ))}
          </div>
          <span className="text-label-s text-ink-muted" aria-live="polite">
            {fill(V.label, { n: i + 1, total: photos.length })}
          </span>
        </div>
      )}
    </div>
  );
}
