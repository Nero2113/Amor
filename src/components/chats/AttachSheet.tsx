"use client";

import { useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const C = app.chats;

/** A picked photo or video, previewed with a caption box before it's sent (like WhatsApp). */
export function AttachSheet({
  file,
  url,
  busy,
  onSend,
  onClose,
}: {
  file: File | null;
  /** A local link to preview it (made and cleaned up by the chat). */
  url?: string;
  busy: boolean;
  onSend: (caption: string) => void;
  onClose: () => void;
}) {
  // A fresh sheet (and empty caption) for each file: the parent keys this by file.
  const [caption, setCaption] = useState("");
  const video = !!file && file.type.startsWith("video/");
  return (
    <Sheet open={!!file} onClose={onClose} label={C.attachTitle}>
      <div className="flex min-h-0 flex-col gap-3 px-4 pt-4 pb-4">
        <h2 className="pr-12 text-heading-s text-ink">{C.attachTitle}</h2>
        <div className="grid max-h-[55dvh] min-h-0 place-items-center overflow-hidden rounded-[6px] bg-[#2E0A14]">
          {url &&
            (video ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption -- the member's own clip, before sending
              <video
                src={url}
                controls
                playsInline
                className="max-h-[55dvh] w-full object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview
              <img src={url} alt="" className="max-h-[55dvh] w-full object-contain" />
            ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSend(caption);
          }}
          className="flex items-end gap-2"
        >
          <label className="flex flex-1 flex-col gap-1 text-label-s text-ink-muted">
            {C.caption}
            <input
              value={caption}
              maxLength={1000}
              onChange={(e) => setCaption(e.target.value)}
              className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m text-ink"
            />
          </label>
          <Button type="submit" disabled={busy}>
            {C.send}
          </Button>
        </form>
      </div>
    </Sheet>
  );
}
