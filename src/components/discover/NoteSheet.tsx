"use client";

import { useId, useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { DeckCard } from "@/lib/discover/deck";
import { Sheet } from "./Sheet";

const D = app.discover.deck;
const MAX = 140;

/** Like with a note: a sticky note to pin on your like. They see it on your card, first. */
export function NoteSheet({
  card,
  busy,
  error,
  onClose,
  onSend,
}: {
  card: DeckCard | null;
  busy: boolean;
  error?: string;
  onClose: () => void;
  /** Send the note with a like, or (asSuper) with today's Super Like. */
  onSend: (note: string, asSuper?: boolean) => void;
}) {
  const [note, setNote] = useState("");
  const id = useId();
  const length = note.trim().length;
  return (
    <Sheet
      open={!!card}
      onClose={onClose}
      label={D.noteTitle}
      className="w-[min(28rem,calc(100vw-1.5rem))]"
    >
      <form
        className="flex flex-col gap-4 px-5 pt-12 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (length >= 1 && length <= MAX) onSend(note.trim());
        }}
      >
        <h2 className="text-heading-m text-ink">{D.noteTitle}</h2>
        <div className="-rotate-1 rounded-[3px] bg-[#FFE7B8] p-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
          <label htmlFor={id} className="text-label-s text-ink-muted">
            {card ? D.noteLabel.replace("{name}", card.name) : ""}
          </label>
          <textarea
            id={id}
            value={note}
            maxLength={MAX}
            rows={3}
            onChange={(e) => setNote(e.target.value)}
            aria-describedby={`${id}-hint`}
            className="mt-1 w-full resize-none bg-transparent text-body-m text-ink outline-none"
          />
        </div>
        <p id={`${id}-hint`} className="flex justify-between text-body-s text-ink-muted">
          <span>{D.noteHint}</span>
          <span aria-live="polite" className="tabular-nums">
            {D.noteCount.replace("{n}", String(note.length))}
          </span>
        </p>
        <FormError message={error} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="gold"
            disabled={busy || length < 1}
            onClick={() => length <= MAX && onSend(note.trim(), true)}
          >
            {D.sendSuper}
          </Button>
          <Button type="submit" disabled={busy || length < 1}>
            <span aria-hidden="true">♥</span> {D.sendLike}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
