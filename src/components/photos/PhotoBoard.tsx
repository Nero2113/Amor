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
  setPhotoCrop,
  type PhotosState,
} from "@/lib/photos/actions";
import { DEFAULT_CROP, type Crop } from "@/lib/photos/crop";
import type { MemberPhoto } from "@/lib/photos/data";
import { preparePhoto, type PreparedPhoto } from "@/lib/photos/shrink";
import { CroppedPhoto } from "./CroppedPhoto";
import { PhotoEditor } from "./PhotoEditor";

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
/** Same limit as the server (src/lib/photos/process.ts), so big files get a clear message here. */
const MAX_BYTES = 15 * 1024 * 1024;
const isImage = (f: File) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name);

type Pending = { src: string; width: number; height: number; crop: Crop };
type Editing =
  | {
      mode: "new";
      frame: number;
      prepared: PreparedPhoto & { width: number; height: number };
      src: string;
      queue: { i: number; total: number };
      rest: [File, number][];
    }
  | { mode: "edit"; frame: number; photo: MemberPhoto };

/**
 * Design: onboarding "build your scrapbook" › photos. Six numbered polaroids in reading order
 * (1 2 3 / 4 5 6); frame 1 is the main photo. Tap an empty frame (or drag a photo onto it on a
 * computer) and the photo opens full screen in the "darkroom": choose the crop, get a friendly
 * note if it looks blurry or dark, then tape it in. Tap a filled frame to edit it.
 */
export function PhotoBoard({ initial }: { initial: MemberPhoto[] }) {
  const [photos, setPhotos] = useState(initial);
  const [pending, setPending] = useState<Record<number, Pending>>({}); // uploading, by frame
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string>();
  const [over, setOver] = useState<number>();
  const [busy, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const target = useRef(1);
  const uploads = useRef<Promise<void>>(Promise.resolve());
  const [next, finish] = useActionState(finishPhotos, {});

  const byFrame = new Map(photos.map((p) => [p.position, p]));
  const apply = (r: PhotosState) => {
    setPhotos(r.photos);
    setError(r.error);
  };

  /** Upload in the background, one at a time, so a slow connection isn't flooded. */
  function upload(blob: Blob, name: string, frame: number, crop: Crop, preview?: Pending) {
    if (preview) setPending((p) => ({ ...p, [frame]: preview }));
    uploads.current = uploads.current.then(async () => {
      try {
        const form = new FormData();
        form.set("photo", blob, name);
        form.set("position", String(frame));
        form.set("cropX", String(crop.x));
        form.set("cropY", String(crop.y));
        form.set("cropZoom", String(crop.zoom));
        apply(await addPhoto(form));
      } catch {
        setError("We couldn't add that photo. Check your connection and try again.");
      } finally {
        setPending((p) =>
          Object.fromEntries(Object.entries(p).filter(([k]) => k !== String(frame))),
        );
        if (preview) URL.revokeObjectURL(preview.src);
      }
    });
  }

  /** Open the next picked photo in the darkroom (or send it straight up if it can't be shown). */
  async function openNext(queue: [File, number][], total: number) {
    const [item, ...rest] = queue;
    if (!item) return setEditing(null);
    const [file, frame] = item;
    const prepared = await preparePhoto(file);
    if (prepared.width === null || prepared.height === null) {
      // The browser can't display this file (some HEIC files): the server converts it, and
      // the crop can be adjusted afterwards by tapping the frame.
      upload(prepared.blob, file.name, frame, DEFAULT_CROP);
      return openNext(rest, total);
    }
    setEditing({
      mode: "new",
      frame,
      prepared: { ...prepared, width: prepared.width, height: prepared.height },
      src: URL.createObjectURL(prepared.blob),
      queue: { i: total - rest.length, total },
      rest,
    });
  }

  /** The first photo goes in the chosen frame; any extra ones fill the next empty frames. */
  function place(files: File[], frame: number) {
    const picked = files.filter(isImage);
    if (!picked.length) return setError(P.pickError);
    const images = picked.filter((f) => f.size <= MAX_BYTES);
    setError(images.length < picked.length ? P.tooBig : undefined);
    if (!images.length) return;
    const taken = new Set([...byFrame.keys(), ...Object.keys(pending).map(Number)]);
    const free = (f: number) => f !== frame && !taken.has(f);
    const order = [
      frame,
      ...FRAMES.filter((f) => free(f) && f > frame),
      ...FRAMES.filter((f) => free(f) && f < frame),
    ];
    const queue = images.slice(0, order.length).map((f, i): [File, number] => [f, order[i]!]);
    void openNext(queue, queue.length);
  }

  const pick = (frame: number) => {
    target.current = frame;
    input.current?.click();
  };
  const closeEditor = () => {
    if (editing?.mode === "new") URL.revokeObjectURL(editing.src);
    setEditing(null);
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
  const run = (fn: () => Promise<PhotosState>) =>
    startTransition(async () => {
      apply(await fn());
      setEditing(null);
    });

  const editorPhoto =
    editing?.mode === "new"
      ? {
          src: editing.src,
          width: editing.prepared.width,
          height: editing.prepared.height,
          crop: DEFAULT_CROP,
        }
      : editing?.mode === "edit"
        ? {
            src: editing.photo.url,
            width: editing.photo.width,
            height: editing.photo.height,
            crop: editing.photo.crop,
          }
        : null;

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
                "relative animate-drop-in rounded-[3px] bg-surface p-1.5 pb-6 shadow-[0_3px_10px_rgba(46,10,20,0.16)] transition-transform duration-200",
                over === n ? "scale-[1.04] rotate-0" : look.tilt,
              )}
              style={{ animationDelay: `${(n - 1) * 90}ms` }}
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2px]">
                {photo ? (
                  <>
                    <CroppedPhoto
                      src={photo.url}
                      alt={fill(P.photoAlt, n)}
                      width={photo.width}
                      height={photo.height}
                      crop={photo.crop}
                    />
                    <button
                      type="button"
                      aria-label={fill(P.editLabel, n)}
                      onClick={() => setEditing({ mode: "edit", frame: n, photo })}
                      className="absolute inset-0 cursor-pointer"
                    />
                  </>
                ) : preview ? (
                  <>
                    <CroppedPhoto
                      src={preview.src}
                      alt=""
                      width={preview.width}
                      height={preview.height}
                      crop={preview.crop}
                      className="animate-pulse opacity-75"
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
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0.5 text-center text-[0.7rem] font-bold text-ink-muted"
                >
                  {P.tapToEdit}
                </span>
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

      <PhotoEditor
        key={editorPhoto?.src ?? "none"}
        open={!!editing}
        frame={editing?.frame ?? 1}
        mode={editing?.mode ?? "new"}
        photo={editorPhoto}
        issues={editing?.mode === "new" ? editing.prepared.issues : []}
        queue={editing?.mode === "new" ? editing.queue : undefined}
        busy={busy}
        onClose={closeEditor}
        onConfirm={(crop) => {
          if (!editing) return;
          if (editing.mode === "new") {
            const { prepared, frame, src, rest, queue } = editing;
            upload(prepared.blob, `photo-${frame}.jpg`, frame, crop, {
              src,
              width: prepared.width,
              height: prepared.height,
              crop,
            });
            setEditing(null); // close straight away, so a second tap can't tape it in twice
            void openNext(rest, queue.total);
          } else {
            const { photo } = editing;
            run(() => setPhotoCrop(photo.id, crop));
          }
        }}
        onChooseAnother={() => {
          const frame = editing?.frame ?? 1;
          closeEditor();
          pick(frame);
        }}
        onMakeMain={
          editing?.mode === "edit" && editing.frame > 1
            ? () => run(() => makeMainPhoto(editing.photo.id))
            : undefined
        }
        onRemove={
          editing?.mode === "edit" ? () => run(() => removePhoto(editing.photo.id)) : undefined
        }
      />
    </div>
  );
}
