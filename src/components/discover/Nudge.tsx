"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const T = app.traits;
const KEY = "amor:nudge-dismissed";

/** A sticky note above the deck: answer the values questions, and/or set your type. "Not now"
 *  hides it on this device (a convenience only; nothing depends on it). */
export function Nudge({ values, type }: { values: boolean; type: boolean }) {
  // Read once on this device; hidden while the page is being built on the server.
  const stored = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return localStorage.getItem(KEY);
      } catch {
        return null;
      }
    },
    () => "1",
  );
  const [dismissed, setDismissed] = useState(false);
  const hidden = dismissed || stored === "1";
  if (hidden || (!values && !type)) return null;
  return (
    <aside
      data-testid="nudge"
      aria-label={T.title}
      className="flex w-full max-w-[36rem] -rotate-[0.6deg] flex-col gap-3 self-center rounded-[3px] bg-[#FFE7B8] px-4 py-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      {values && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-body-s text-ink">
          {T.nudgeValues}
          <Button href="/profile/values" variant="secondary">
            {T.nudgeValuesCta}
          </Button>
        </p>
      )}
      {type && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-body-s text-ink">
          {T.nudgeType}
          <Button href="/profile/traits?from=discover" variant="secondary">
            {T.nudgeTypeCta}
          </Button>
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(KEY, "1");
          } catch {
            // private mode: just hide for now
          }
          setDismissed(true);
        }}
        className="self-end text-label-s text-ink-muted underline decoration-dashed underline-offset-4"
      >
        {T.dismiss}
      </button>
    </aside>
  );
}
