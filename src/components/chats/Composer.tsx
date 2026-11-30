"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { MAX_MESSAGE } from "@/lib/chats/types";

const C = app.chats;

/** The message box: Enter sends, Shift+Enter makes a new line; up to 1000 characters. */
export function Composer({
  name,
  onSend,
  extra,
  value,
  onChange,
  textHidden = false,
}: {
  name: string;
  /** Resolves true when sent (the box then empties). */
  onSend: (text: string) => Promise<boolean>;
  /** e.g. the voice-note recorder. */
  extra?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  /** While a voice note is being recorded, the text box and Send step aside. */
  textHidden?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const length = value.trim().length;
  const tooLong = value.length > MAX_MESSAGE;
  const ready = length > 0 && !tooLong && !busy;
  const send = async () => {
    if (!ready) return;
    setBusy(true);
    const ok = await onSend(value.trim());
    setBusy(false);
    if (ok) onChange("");
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
      className="flex flex-col gap-1.5 border-t border-dashed border-line bg-surface/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-end gap-2">
        {extra}
        {!textHidden && (
          <>
            <label htmlFor="chat-message" className="sr-only">
              {C.messageLabel.replace("{name}", name)}
            </label>
            <textarea
              id="chat-message"
              rows={1}
              value={value}
              placeholder={C.placeholder}
              aria-invalid={tooLong || undefined}
              aria-describedby="chat-count"
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
              className="max-h-40 min-h-11 flex-1 resize-none rounded-md border border-line bg-app px-3 py-2.5 text-body-m text-ink outline-none [field-sizing:content] placeholder:text-ink-muted focus-visible:border-2 focus-visible:border-focus"
            />
            <Button type="submit" disabled={!ready}>
              {C.send}
            </Button>
          </>
        )}
      </div>
      <p id="chat-count" aria-live="polite" className="min-h-5 px-1 text-label-s text-ink-muted">
        {tooLong ? (
          <span className="text-danger">{C.tooLong}</span>
        ) : value.length > MAX_MESSAGE - 100 ? (
          C.count.replace("{n}", String(value.length))
        ) : (
          ""
        )}
      </p>
    </form>
  );
}
