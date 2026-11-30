"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

/** A light, scrapbook-paper sheet over the deck (a real modal dialog: focus stays inside,
 *  Escape closes it). */
export function Sheet({
  open,
  onClose,
  label,
  children,
  className,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  className?: string;
  /** Full screen on phones, a big panel on laptops (the full profile). */
  wide?: boolean;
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
      className={cn(
        "m-auto max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-1.5rem))] rounded-[6px] bg-app p-0 text-ink shadow-[0_12px_40px_rgba(46,10,20,0.35)] backdrop:bg-[#2E0A14]/55",
        wide &&
          "max-sm:m-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:w-screen max-sm:max-w-none max-sm:rounded-none sm:w-[min(64rem,calc(100vw-3rem))]",
        className,
      )}
    >
      {open && (
        <div
          className={cn(
            "relative flex max-h-[calc(100dvh-2rem)] flex-col",
            wide && "max-sm:h-dvh max-sm:max-h-dvh",
          )}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label={app.discover.deck.close}
            className="absolute top-2 right-2 z-10 grid size-11 place-items-center rounded-full bg-surface text-heading-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.2)]"
          >
            ×
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}
