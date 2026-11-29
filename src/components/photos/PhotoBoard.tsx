"use client";

import { useActionState, useRef, useState, useTransition, type DragEvent } from "react";
import { FormError, SubmitButton } from "@/components/onboarding/SubmitButton";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import {
  addPhoto,
  finishPhotos,
  makeMainPhoto,
  removePhoto,
  type PhotosState,
} from "@/lib/photos/actions";
import type { MemberPhoto } from "@/lib/photos/data";
import { shrinkForUpload } from "@/lib/photos/shrink";

const P = app.onboarding.steps.photos;
const FRAMES = [1, 2, 3, 4, 5, 6];
const fill = (s: string, n: number) => s.replace("{n}", String(n));
/** A gentle scrapbook tilt and a tape colour per frame, so each polaroid has its own look. */
const LOOK: Record<number, { tilt: string; tape: string }> = {
  1: { tilt: "-rotate-[2.5deg]", tape: "bg-highlight/85" },
  2: { tilt: "rotate-[1.5deg]", tape: "bg-accent/55" },
  3: { tilt: "-rotate-1", tape: "bg-[#FFD9CC]" },
  4: { tilt: "rotate-2", tape: "bg-[#FFD9CC]" },
  5: { tilt: "-rotate-[1.5deg]", tape: "bg-highlight/85" },
  6: { tilt: "rotate-1", tape: "bg-accent/55" },
};
const isImage = (f: File) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name);

/**
 * Design: onboarding "build your scrapbook" › photos. Six numbered polaroids in reading
 * order (1 2 3 / 4 5 6); frame 1 is the main photo. Tap a frame to put a photo in that frame
 * (a phone offers its gallery and camera); on a computer you can also drag a photo onto any
 * frame. Dropping onto a frame that has a photo replaces it.
 */
export function PhotoBoard({ initial }: { initial: MemberPhoto[] }) {
  const [photos, setPhotos] = useState(initial);
  const [pending, setPending] = useState<Record<number, string>>({}); // frame → local preview
  const [error, setError] = useState<string>();
  const [over, setOver] = useState<number>();
  const [busy, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const target = useRef(1);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [next, finish] = useActionState(finishPhotos, {});

  const byFrame = new Map(photos.map((p) => [p.position, p]));
  const apply = (r: PhotosState) => {
    setPhotos(r.photos);
    setError(r.error);
  };

  function upload(file: File, frame: number) {
    const preview = URL.createObjectURL(file);
    setPending((p) => ({ ...p, [frame]: preview }));
    // One upload at a time, in order, so a slow connection isn't flooded.
    queue.current = queue.current.then(async () => {
      try {
        const form = new FormData();
        form.set("photo", await shrinkForUpload(file), file.name);
        form.set("position", String(frame));
        apply(await addPhoto(form));
      } catch {
        setError("We couldn't add that photo. Check your connection and try again.");
      } finally {
        setPending((p) =>
          Object.fromEntries(Object.entries(p).filter(([k]) => k !== String(frame))),
        );
        URL.revokeObjectURL(preview);
      }
    });
  }

  /** The first photo goes in the chosen frame; any extra ones fill the next empty frames. */
  function place(files: File[], frame: number) {
    const images = files.filter(isImage);
    if (!images.length) return setError(P.pickError);
    setError(undefined);
    const taken = new Set([...byFrame.keys(), ...Object.keys(pending).map(Number)]);
    const free = (f: number) => f !== frame && !taken.has(f);
    const order = [
      frame,
      ...FRAMES.filter((f) => free(f) && f > frame),
      ...FRAMES.filter((f) => free(f) && f < frame),
    ];
    images.slice(0, order.length).forEach((file, i) => upload(file, order[i]!));
  }

  const pick = (frame: number) => {
    target.current = frame;
    input.current?.click();
  };
  const dropOn = (frame: number) => ({
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(frame);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(undefined);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(undefined);
      place([...e.dataTransfer.files], frame);
    },
  });
  const run = (fn: () => Promise<PhotosState>) => startTransition(async () => apply(await fn()));

  return (
    <div className="flex flex-1 flex-col gap-5">
      <ol
        data-testid="photo-board"
        className="mx-auto grid w-full max-w-[34rem] grid-cols-3 gap-x-3 gap-y-6 pt-3"
      >
        {FRAMES.map((n) => {
          const photo = byFrame.get(n);
          const preview = pending[n];
          const look = LOOK[n]!;
          return (
            <li
              key={n}
              data-testid="photo-slot"
              data-frame={n}
              data-filled={photo ? "" : undefined}
              {...dropOn(n)}
              className={cn(
                "relative animate-drop-in rounded-[3px] bg-surface p-1.5 pb-7 shadow-[0_3px_10px_rgba(46,10,20,0.16)] transition-transform duration-200",
                over === n ? "scale-[1.04] rotate-0" : look.tilt,
              )}
              style={{ animationDelay: `${(n - 1) * 90}ms` }}
            >
              <div className="relative aspect-[4/5]">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- private, short-lived Storage links
                  <img
                    src={photo.url}
                    alt={fill(P.photoAlt, n)}
                    className="absolute inset-0 size-full rounded-[2px] object-cover object-[50%_35%]"
                  />
                ) : preview ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                    <img
                      src={preview}
                      alt=""
                      className="absolute inset-0 size-full animate-pulse rounded-[2px] object-cover opacity-70"
                    />
                    <span role="status" className="sr-only">
                      {P.uploading}
                    </span>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => pick(n)}
                    aria-label={fill(P.addLabel, n)}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[2px] border-2 border-dashed border-line-subtle text-ink-muted transition-colors hover:border-accent hover:text-accent"
                  >
                    <span aria-hidden="true" className="text-heading-m leading-none">
                      +
                    </span>
                    <span className="text-label-s">{P.add}</span>
                  </button>
                )}
                {over === n && (
                  <span className="pointer-events-none absolute inset-0 grid place-items-center rounded-[2px] border-[3px] border-dashed border-accent bg-surface text-label-s text-ink-brand">
                    {P.dropHere}
                  </span>
                )}
              </div>

              {/* Each frame's strip of tape carries its number, so the order is clear. */}
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute -top-2.5 left-1/2 grid h-5 min-w-9 -translate-x-1/2 -rotate-[4deg] place-items-center px-1.5 text-label-s text-ink",
                  look.tape,
                )}
              >
                {n}
              </span>

              {n === 1 && (
                <span className="pointer-events-none absolute top-3 -left-2 -rotate-[10deg] rounded-full bg-highlight px-2.5 py-0.5 text-label-s text-on-accent shadow-[0_2px_6px_rgba(46,10,20,0.25)]">
                  {P.main}
                </span>
              )}

              {photo && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => removePhoto(photo.id))}
                  aria-label={fill(P.remove, n)}
                  className="absolute -top-3 -right-3 grid size-11 place-items-center disabled:opacity-50"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-brand-strong text-label-m text-on-brand shadow-[0_2px_6px_rgba(46,10,20,0.3)]">
                    ×
                  </span>
                </button>
              )}
              {photo && n > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => makeMainPhoto(photo.id))}
                  aria-label={fill(P.makeMainLabel, n)}
                  className="absolute inset-x-0 -bottom-2 flex min-h-11 items-center justify-center disabled:opacity-50"
                >
                  <span className="rotate-[-2deg] rounded-[2px] bg-[#FFE7B8] px-2 py-0.5 text-label-s text-ink shadow-[0_1px_4px_rgba(46,10,20,0.2)]">
                    {P.makeMain}
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <input
        ref={input}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        hidden
        data-testid="photo-input"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ""; // picking the same photo again still works
          place(files, target.current);
        }}
      />

      <div className="flex flex-wrap items-center gap-3">
        <p className="-rotate-1 rounded-[3px] bg-[#FFD9CC] px-3 py-2 text-body-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.1)]">
          {P.privacy}
        </p>
        <span data-testid="photo-count" className="text-label-s text-ink-muted">
          {fill(P.count, photos.length)}
        </span>
      </div>
      <p className="hidden text-body-s text-ink-muted pointer-fine:block">{P.pcHint}</p>
      <FormError message={error} />

      <div className="flex-1" />
      <form action={finish} className="flex flex-col gap-3">
        <FormError message={next.error} />
        <SubmitButton>{app.onboarding.next}</SubmitButton>
      </form>
    </div>
  );
}
