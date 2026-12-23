"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { EmojiPanel } from "./EmojiPanel";
import { insertAt } from "./emoji";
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
  replying,
  onCancelReply,
  onAttach,
  onTyping,
  onPrompts,
  promptsLabel,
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
  /** The message being replied to, shown above the box. */
  replying?: { name: string; text: string } | null;
  onCancelReply?: () => void;
  /** 📎: a photo or video picked to send. */
  onAttach?: (file: File) => void;
  /** Each keystroke (the other person sees "typing…"). */
  onTyping?: () => void;
  /** 💬: open their prompts to reply to one. */
  onPrompts?: () => void;
  promptsLabel?: string;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  // Starting a reply (swipe, menu or prompt) puts the cursor straight in the box.
  const replyKey = replying ? `${replying.name}:${replying.text}` : "";
  useEffect(() => {
    if (replyKey) box.current?.focus();
  }, [replyKey]);
  const [busy, setBusy] = useState(false);
  const [emoji, setEmoji] = useState(false);
  // A text box keeps its cursor after losing focus to the panel: the emoji goes there.
  const pick = (e: string) => {
    const el = box.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = insertAt(value, start, end, e);
    onChange(next.text);
    requestAnimationFrame(() => el?.setSelectionRange(next.caret, next.caret));
  };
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
      className="flex flex-col gap-1.5 border-t border-dashed border-line bg-surface/95 px-[max(0.5rem,calc((100%-48rem)/2))] pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      {replying && (
        <div
          data-testid="replying"
          className="flex items-center gap-2 rounded-[8px] border-l-4 border-brand bg-app px-3 py-1.5"
        >
          <p className="min-w-0 flex-1 text-body-s">
            <span className="block text-label-s text-ink-brand">
              {C.replyingTo.replace("{name}", replying.name)}
            </span>
            <span className="line-clamp-1 text-ink-muted">{replying.text}</span>
          </p>
          <button
            type="button"
            aria-label={C.cancelReply}
            onClick={onCancelReply}
            className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-focus"
          >
            ✕
          </button>
        </div>
      )}
      {emoji && !textHidden && <EmojiPanel onPick={pick} onClose={() => setEmoji(false)} />}
      {/* WhatsApp's layout: one rounded pill (emoji, the message, 💬 while empty, 📎) and a round button beside
          it that's the mic while the box is empty and Send once there's something to send. */}
      <div className="flex items-end gap-1.5">
        {textHidden ? (
          extra
        ) : (
          <>
            <div
              data-testid="composer-pill"
              className="flex min-w-0 flex-1 items-end rounded-[1.6rem] border border-line bg-app px-1 focus-within:outline-3 focus-within:outline-offset-1 focus-within:outline-focus"
            >
              <button
                type="button"
                aria-label={emoji ? C.emoji.close : C.emoji.open}
                aria-expanded={emoji}
                onClick={() => setEmoji((x) => !x)}
                className={cn(
                  "grid size-11 shrink-0 place-items-center rounded-full text-heading-s text-ink-muted hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-focus",
                  emoji && "bg-[#FFE7B8]",
                )}
              >
                <span aria-hidden="true">😊</span>
              </button>
              <label htmlFor="chat-message" className="sr-only">
                {C.messageLabel.replace("{name}", name)}
              </label>
              <textarea
                ref={box}
                id="chat-message"
                rows={1}
                value={value}
                placeholder={C.placeholder}
                aria-invalid={tooLong || undefined}
                aria-describedby="chat-count"
                onChange={(e) => {
                  onChange(e.target.value);
                  onTyping?.();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
                className="max-h-40 min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2.5 text-body-m text-ink outline-none [field-sizing:content] placeholder:text-ink-muted"
              />
              {onPrompts && !value && (
                <button
                  type="button"
                  aria-label={promptsLabel}
                  onClick={onPrompts}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-heading-s text-ink-muted hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-focus"
                >
                  <span aria-hidden="true">💬</span>
                </button>
              )}
              {onAttach && (
                <>
                  <button
                    type="button"
                    aria-label={C.attach}
                    onClick={() => fileInput.current?.click()}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-heading-s text-ink-muted hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-focus"
                  >
                    <span aria-hidden="true">📎</span>
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    hidden
                    data-testid="attach-input"
                    accept="image/*,video/mp4,video/quicktime,.heic,.heif,.mov"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) onAttach(f);
                    }}
                  />
                </>
              )}
            </div>
            {value.length > 0 || !extra ? (
              <button
                type="submit"
                aria-label={C.send}
                disabled={!ready}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent shadow-[0_2px_6px_rgba(46,10,20,0.2)] transition-opacity focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-5 translate-x-px"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" />
                </svg>
              </button>
            ) : (
              extra
            )}
          </>
        )}
      </div>
      <p id="chat-count" aria-live="polite" className="px-3 text-label-s text-ink-muted">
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
