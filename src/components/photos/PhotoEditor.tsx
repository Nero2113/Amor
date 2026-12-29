"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { cropBox, FRAME_ASPECT, MAX_ZOOM, type Crop } from "@/lib/photos/crop";
import type { PhotoIssue } from "@/lib/photos/quality";
import { Darkroom, darkButton, ZoomStage } from "./PhotoViewer";

const E = app.photos.editor;
const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export type EditorPhoto = { src: string; width: number; height: number; crop: Crop };

/** Keep the focus point where moving it still changes what the frame shows. */
function settle(c: Crop, imageAspect: number): Crop {
  const b = cropBox({
    crop: { x: 0.5, y: 0.5, zoom: c.zoom },
    imageAspect,
    boxAspect: FRAME_ASPECT,
  });
  const hx = 50 / b.width,
    hy = 50 / b.height;
  return { zoom: c.zoom, x: clamp(c.x, hx, 1 - hx), y: clamp(c.y, hy, 1 - hy) };
}

/**
 * The whole photo under a 4:5 crop window, like laying a polaroid frame over a print.
 * Drag to move, pinch / scroll / slider to zoom, arrow keys and + / − on a keyboard.
 */
function CropStage({
  photo,
  crop,
  onCrop,
}: {
  photo: EditorPhoto;
  crop: Crop;
  onCrop: (c: Crop) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const pts = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number; zoom: number } | null>(null);
  const aspect = photo.width / photo.height;

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const winH = Math.max(0, Math.min(size.h - 40, ((size.w - 56) * 5) / 4));
  const winW = winH * FRAME_ASPECT;
  const winL = (size.w - winW) / 2,
    winT = (size.h - winH) / 2;
  const b = cropBox({ crop, imageAspect: aspect, boxAspect: FRAME_ASPECT });
  const img = {
    width: (b.width / 100) * winW,
    height: (b.height / 100) * winH,
    left: winL + (b.left / 100) * winW,
    top: winT + (b.top / 100) * winH,
  };
  const move = (dx: number, dy: number) =>
    onCrop(settle({ ...crop, x: crop.x - dx / img.width, y: crop.y - dy / img.height }, aspect));
  const zoomTo = (z: number) => onCrop(settle({ ...crop, zoom: clamp(z, 1, MAX_ZOOM) }, aspect));

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo(crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });

  return (
    <div
      ref={stage}
      data-testid="crop-stage"
      className="relative size-full cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pts.current.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.current.size === 2) {
          const [p, q] = [...pts.current.values()] as [[number, number], [number, number]];
          pinch.current = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), zoom: crop.zoom };
        }
      }}
      onPointerMove={(e) => {
        const prev = pts.current.get(e.pointerId);
        if (!prev) return;
        pts.current.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch.current && pts.current.size === 2) {
          const [p, q] = [...pts.current.values()] as [[number, number], [number, number]];
          zoomTo((pinch.current.zoom * Math.hypot(p[0] - q[0], p[1] - q[1])) / pinch.current.d);
        } else if (pts.current.size === 1) move(e.clientX - prev[0], e.clientY - prev[1]);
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
      {winW > 0 && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview or private link */}
          <img
            src={photo.src}
            alt=""
            draggable={false}
            className="absolute max-w-none"
            style={{ width: img.width, height: img.height, left: img.left, top: img.top }}
          />
          {/* The crop window: a polaroid-white frame; everything outside it is dimmed. It is a
              two-way drag area with no standard ARIA role, so it takes keyboard focus itself
              (arrow keys move, + and − zoom) and its label explains how. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- see above */}
          <div
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- see above
            tabIndex={0}
            role="application"
            aria-roledescription="crop"
            aria-label={E.cropArea}
            data-testid="crop-window"
            onKeyDown={(e) => {
              const step = 12;
              const keys: Record<string, () => void> = {
                ArrowLeft: () => move(step, 0),
                ArrowRight: () => move(-step, 0),
                ArrowUp: () => move(0, step),
                ArrowDown: () => move(0, -step),
                "+": () => zoomTo(crop.zoom + 0.1),
                "=": () => zoomTo(crop.zoom + 0.1),
                "-": () => zoomTo(crop.zoom - 0.1),
              };
              if (keys[e.key]) {
                e.preventDefault();
                keys[e.key]!();
              }
            }}
            className="absolute rounded-[2px] shadow-[0_0_0_100vmax_rgba(18,4,8,0.62)] outline-offset-4 ring-[5px] ring-[#FFFDFB]"
            style={{ width: winW, height: winH, left: winL, top: winT }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.3)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.3)_1px,transparent_1px)] bg-[length:33.34%_33.34%] bg-[position:-1px_-1px]"
            />
            <span
              aria-hidden="true"
              className="absolute -top-3.5 left-1/2 h-5 w-12 -translate-x-1/2 -rotate-[4deg] bg-highlight/85"
            />
          </div>
        </>
      )}
    </div>
  );
}

/**
 * The photo editor ("darkroom"): opens full screen when a photo is picked or a filled frame is
 * tapped. Shows the whole photo with a crop window, a friendly sticky note if the photo looks
 * blurry, dark or small, and the actions for that frame.
 */
export function PhotoEditor({
  open,
  frame,
  mode,
  photo,
  issues = [],
  queue,
  busy,
  onClose,
  onConfirm,
  onChooseAnother,
  onMakeMain,
  onRemove,
  onRotate,
}: {
  open: boolean;
  frame: number;
  /** "new": a photo just picked for this frame. "edit": the photo already in it. */
  mode: "new" | "edit";
  photo: EditorPhoto | null;
  issues?: PhotoIssue[];
  queue?: { i: number; total: number };
  busy?: boolean;
  onClose: () => void;
  onConfirm: (crop: Crop) => void;
  onChooseAnother?: () => void;
  onMakeMain?: () => void;
  onRemove?: () => void;
  /** Turn the photo a quarter clockwise (the crop starts again). */
  onRotate?: () => void;
}) {
  const [crop, setCrop] = useState<Crop | null>(null);
  const [view, setView] = useState<"crop" | "whole">("crop");
  const current = crop ?? photo?.crop ?? { x: 0.5, y: 0.35, zoom: 1 };
  const issue = mode === "new" ? issues[0] : undefined;

  return (
    <Darkroom open={open && !!photo} onClose={onClose} label={fill(E.frame, { n: frame })}>
      <div className="flex items-center gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1">
        <h2 className="flex-1 px-2 text-heading-s">
          {fill(E.frame, { n: frame })}
          {queue && queue.total > 1 && (
            <span className="ml-2 text-label-s text-[#FFEDE4]/70">
              {fill(E.queue, { i: queue.i, total: queue.total })}
            </span>
          )}
        </h2>
        <button type="button" onClick={onClose} aria-label={E.close} className={darkButton}>
          ×
        </button>
      </div>

      {/* Crop / Whole photo */}
      <div
        role="radiogroup"
        aria-label={E.crop}
        className="mx-auto flex rounded-full bg-white/10 p-1"
      >
        {(["crop", "whole"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={view === v}
            onClick={() => setView(v)}
            className={cn(
              "min-h-11 rounded-full px-4 text-label-s transition-colors",
              view === v ? "bg-[#FFEDE4] text-ink" : "text-[#FFEDE4]/85 hover:text-[#FFEDE4]",
            )}
          >
            {v === "crop" ? E.crop : E.whole}
          </button>
        ))}
      </div>

      <div className="relative mt-2 min-h-0 flex-1">
        {photo &&
          (view === "crop" ? (
            <CropStage photo={photo} crop={current} onCrop={setCrop} />
          ) : (
            <ZoomStage src={photo.src} alt="" />
          ))}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {view === "crop" ? (
          <div className="flex items-center gap-3">
            <label className="flex flex-1 items-center gap-3 text-label-s">
              {E.zoom}
              <input
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={current.zoom}
                onChange={(e) =>
                  photo &&
                  setCrop(
                    settle(
                      { ...current, zoom: Number(e.target.value) },
                      photo.width / photo.height,
                    ),
                  )
                }
                className="min-h-11 flex-1 accent-accent"
              />
            </label>
            {onRotate && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setCrop(null);
                  onRotate();
                }}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-white/10 px-4 text-label-s text-[#FFEDE4] hover:bg-white/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50"
              >
                <span aria-hidden="true">↻</span> {E.rotate}
              </button>
            )}
          </div>
        ) : (
          <p className="text-center text-body-s text-[#FFEDE4]/75">{app.photos.viewer.hint}</p>
        )}
        {view === "crop" && !issue && (
          <p className="-mt-2 text-center text-body-s text-[#FFEDE4]/70">{E.cropHint}</p>
        )}

        {issue && (
          <div
            role="status"
            data-testid="photo-issue"
            className="animate-stick-on -rotate-1 rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-ink shadow-[0_3px_10px_rgba(0,0,0,0.35)]"
          >
            <p className="text-label-m">{E.issues[issue].title}</p>
            <p className="text-body-s">{E.issues[issue].body}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {mode === "new" ? (
            <button
              type="button"
              onClick={onChooseAnother}
              className="min-h-11 border-b-2 border-dashed border-accent px-1 text-label-m text-[#FFEDE4]"
            >
              {E.chooseAnother}
            </button>
          ) : (
            <div className="flex flex-wrap gap-4">
              {onMakeMain && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onMakeMain}
                  className="min-h-11 border-b-2 border-dashed border-highlight px-1 text-label-m text-[#FFEDE4] disabled:opacity-50"
                >
                  {E.makeMain}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={onRemove}
                className="min-h-11 border-b-2 border-dashed border-accent px-1 text-label-m text-[#FFEDE4] disabled:opacity-50"
              >
                {E.remove}
              </button>
            </div>
          )}
          <Button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(current)}
            className="ml-auto"
          >
            {mode === "edit" ? E.save : issue ? E.useAnyway : E.tapeIn}
          </Button>
        </div>
      </div>
    </Darkroom>
  );
}
