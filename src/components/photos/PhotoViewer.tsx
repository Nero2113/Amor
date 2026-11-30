"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

const V = app.photos.viewer;
const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

/**
 * The whole photo, uncropped, filling the screen. Double-tap / double-click or pinch / scroll
 * to zoom (up to 4×), drag to look around. Shared by the full-screen viewer and the editor.
 */
export function ZoomStage({ src, alt }: { src: string; alt: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const lastTap = useRef(0);

  const clamp = (v: { s: number; x: number; y: number }) => {
    const w = stage.current?.clientWidth ?? 0,
      h = stage.current?.clientHeight ?? 0;
    const s = Math.min(4, Math.max(1, v.s));
    if (s === 1) return { s, x: 0, y: 0 };
    return {
      s,
      x: Math.min(0, Math.max(w - w * s, v.x)),
      y: Math.min(0, Math.max(h - h * s, v.y)),
    };
  };
  const zoomAt = (ns: number, px: number, py: number) =>
    setView((v) =>
      clamp({ s: ns, x: px - (px - v.x) * (ns / v.s), y: py - (py - v.y) * (ns / v.s) }),
    );
  const local = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = stage.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const toggle = (px: number, py: number) =>
    setView((v) => {
      const ns = v.s > 1 ? 1 : 2.5;
      return clamp({ s: ns, x: px - (px - v.x) * (ns / v.s), y: py - (py - v.y) * (ns / v.s) });
    });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const [px, py] = local(e);
      setView((v) => {
        const ns = v.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15);
        return clamp({ s: ns, x: px - (px - v.x) * (ns / v.s), y: py - (py - v.y) * (ns / v.s) });
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });

  return (
    <div
      ref={stage}
      data-zoom={view.s.toFixed(2)}
      className="relative size-full touch-none overflow-hidden select-none"
      onDoubleClick={(e) => toggle(...local(e))}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pts.current.set(e.pointerId, local(e));
        if (e.pointerType === "touch" && pts.current.size === 1) {
          const now = Date.now();
          if (now - lastTap.current < 300) toggle(...local(e));
          lastTap.current = now;
        }
        if (pts.current.size === 2) {
          const [a, b] = [...pts.current.values()] as [[number, number], [number, number]];
          pinch.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: view.s };
        }
      }}
      onPointerMove={(e) => {
        const prev = pts.current.get(e.pointerId);
        if (!prev) return;
        const now = local(e);
        pts.current.set(e.pointerId, now);
        if (pinch.current && pts.current.size === 2) {
          const [a, b] = [...pts.current.values()] as [[number, number], [number, number]];
          zoomAt(
            (pinch.current.s * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.current.d,
            (a[0] + b[0]) / 2,
            (a[1] + b[1]) / 2,
          );
        } else if (pts.current.size === 1) {
          setView((v) => clamp({ ...v, x: v.x + now[0] - prev[0], y: v.y + now[1] - prev[1] }));
        }
      }}
      onPointerUp={(e) => {
        pts.current.delete(e.pointerId);
        if (pts.current.size < 2) pinch.current = null;
      }}
      onPointerCancel={(e) => {
        pts.current.delete(e.pointerId);
        pinch.current = null;
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- private, short-lived Storage links */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={cn(
          "absolute inset-0 size-full origin-top-left object-contain",
          view.s > 1 ? "cursor-grab" : "cursor-zoom-in",
        )}
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
      />
    </div>
  );
}

/** A full-screen dialog on the dark "darkroom" backdrop used by the viewer and the editor. */
export function Darkroom({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        // React passes a nested dialog's Escape up to this one too: only close for our own.
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[#120408] p-0 text-[#FFEDE4] backdrop:bg-[#120408]/80 open:flex open:flex-col"
    >
      {open && children}
    </dialog>
  );
}

export const darkButton =
  "grid size-11 place-items-center rounded-full bg-white/12 text-[#FFEDE4] transition-colors hover:bg-white/20 disabled:opacity-30";

/** Full-screen photos with zoom, and previous / next for several. */
export function PhotoViewer({
  photos,
  index,
  onClose,
  onIndex,
}: {
  photos: { src: string; alt: string }[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const i = index ?? 0;
  const photo = photos[i];
  const many = photos.length > 1;
  return (
    <Darkroom open={index !== null && !!photo} onClose={onClose} label={photo?.alt ?? ""}>
      <div className="flex items-center justify-between px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <span className="px-2 text-label-s" aria-live="polite">
          {many ? fill(V.label, { n: i + 1, total: photos.length }) : ""}
        </span>
        <button type="button" onClick={onClose} aria-label={V.close} className={darkButton}>
          ×
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        {photo && <ZoomStage key={photo.src} src={photo.src} alt={photo.alt} />}
        {many && (
          <>
            <button
              type="button"
              aria-label={V.prev}
              disabled={i === 0}
              onClick={() => onIndex(i - 1)}
              className={cn(darkButton, "absolute top-1/2 left-2 -translate-y-1/2")}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label={V.next}
              disabled={i === photos.length - 1}
              onClick={() => onIndex(i + 1)}
              className={cn(darkButton, "absolute top-1/2 right-2 -translate-y-1/2")}
            >
              ›
            </button>
          </>
        )}
      </div>
      <p className="px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-body-s text-[#FFEDE4]/75">
        {V.hint}
      </p>
    </Darkroom>
  );
}
