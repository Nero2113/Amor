"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { ackWarning } from "@/lib/moderation/actions";

const S = app.standing;

/** A moderator's warning, shown once; "I understand" clears it. */
export function WarningNotice({ text }: { text: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  const ok = () => {
    void ackWarning().catch(() => {});
    ref.current?.close();
  };
  return (
    <dialog
      ref={ref}
      aria-labelledby="warning-title"
      onCancel={(e) => e.preventDefault()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-[6px] bg-app p-6 text-ink shadow-[0_12px_40px_rgba(46,10,20,0.35)] backdrop:bg-[#2E0A14]/55"
    >
      <h2 id="warning-title" className="text-heading-m text-ink">
        {S.warningTitle}
      </h2>
      <p className="mt-3 text-body-m whitespace-pre-wrap text-ink">{text}</p>
      <div className="mt-5">
        <Button type="button" onClick={ok}>
          {S.warningOk}
        </Button>
      </div>
    </dialog>
  );
}
