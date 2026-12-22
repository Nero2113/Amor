"use client";

import Link from "next/link";
import { useState } from "react";
import app from "@/content/app.json";
import { setReadReceipts } from "@/lib/chats/actions";
import { Card } from "./SettingsCards";

const R = app.settings.readReceipts;

/** Read receipts (blue ticks), on or off at once, both ways, like WhatsApp. */
export function ReadReceiptsCard({
  on: initial,
  index,
  save = setReadReceipts,
}: {
  on: boolean;
  index: number;
  /** Previews pass a stand-in. */
  save?: (on: boolean) => Promise<{ error?: string }>;
}) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string>();
  return (
    <Card title={R.title} index={index}>
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-body-m text-ink">
        {R.label}
        <input
          type="checkbox"
          role="switch"
          checked={on}
          onChange={async (e) => {
            const next = e.target.checked;
            setOn(next);
            setError(undefined);
            const r = await save(next).catch(() => ({ error: R.failed }));
            if (r.error) {
              setOn(!next);
              setError(r.error);
            }
          }}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5"
        />
      </label>
      <p className="mt-2 text-body-s text-ink-muted">{R.body}</p>
      <p className="mt-2 text-body-s text-ink-muted">
        ✨ {R.plusNote}{" "}
        <Link href="/plus?from=ticks" className="text-label-s text-ink-brand underline">
          {app.plus.open}
        </Link>
      </p>
      {error && (
        <p role="alert" className="mt-2 text-body-s text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
