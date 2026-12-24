"use client";

import { useEffect, useRef } from "react";
import app from "@/content/app.json";

const C = app.chats;
export const EMOJI = ["❤️", "😂", "😮", "😢", "🙏", "👍"] as const;

/** Long-press / ⋯ on a message: react with one of six, reply, or delete. */
export function MessageMenu({
  mine,
  canUnsend,
  current,
  onReact,
  onReply,
  onDeleteMe,
  onDeleteEveryone,
  onClose,
}: {
  mine: boolean;
  /** Your own message, sent less than an hour ago. */
  canUnsend: boolean;
  /** Your reaction on it, if any (choosing it again takes it away). */
  current?: string;
  onReact: (emoji: string | null) => void;
  onReply: () => void;
  onDeleteMe: () => void;
  onDeleteEveryone: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus();
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  const item =
    "min-h-11 w-full rounded-md px-3 text-left text-label-m text-ink hover:bg-app focus-visible:outline-3 focus-visible:outline-focus";
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={C.options}
      className={`z-20 flex w-64 animate-stick-on flex-col gap-1 rounded-[10px] bg-surface p-2 shadow-[0_8px_24px_rgba(46,10,20,0.25)] ${mine ? "self-end" : "self-start"}`}
    >
      <div className="flex justify-between">
        {EMOJI.map((e) => (
          <button
            key={e}
            type="button"
            role="menuitemradio"
            aria-label={e}
            aria-checked={current === e}
            onClick={() => onReact(current === e ? null : e)}
            className={`grid size-10 place-items-center rounded-full text-heading-s transition-transform hover:scale-125 focus-visible:outline-3 focus-visible:outline-focus ${current === e ? "bg-highlight/40" : ""}`}
          >
            {e}
          </button>
        ))}
      </div>
      <button type="button" role="menuitem" onClick={onReply} className={item}>
        ↩︎ {C.reply}
      </button>
      <button type="button" role="menuitem" onClick={onDeleteMe} className={item}>
        🗑 {C.deleteMe}
      </button>
      {canUnsend && (
        <button
          type="button"
          role="menuitem"
          onClick={onDeleteEveryone}
          className={`${item} text-danger`}
        >
          🗑 {C.deleteEveryone}
        </button>
      )}
    </div>
  );
}
