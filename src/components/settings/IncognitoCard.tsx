"use client";

import Link from "next/link";
import { useState } from "react";
import app from "@/content/app.json";
import { setIncognitoAction } from "@/lib/plus/actions";
import { Card } from "./SettingsCards";

const I = app.settings.incognito;

/** Incognito (Amor Plus): only people you've liked see you. Free members see it's part of Plus. */
export function IncognitoCard({
  plus,
  on: initial,
  index,
  save = setIncognitoAction,
}: {
  plus: boolean;
  on: boolean;
  index: number;
  /** Previews pass a stand-in. */
  save?: (on: boolean) => Promise<{ error?: string }>;
}) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string>();
  return (
    <Card title={I.title} index={index}>
      {plus ? (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-body-m text-ink">
          <span>{I.label}</span>
          <input
            type="checkbox"
            role="switch"
            checked={on}
            onChange={async (e) => {
              const next = e.target.checked;
              setOn(next);
              setError(undefined);
              const r = await save(next).catch(() => ({ error: I.failed }));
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
      ) : null}
      <p className="mt-2 text-body-s text-ink-muted">{I.body}</p>
      {!plus && (
        <Link
          href="/plus?from=incognito"
          className="mt-2 inline-flex min-h-11 items-center text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
        >
          ✨ {I.getPlus}
        </Link>
      )}
      {error && (
        <p role="alert" className="mt-2 text-body-s text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
