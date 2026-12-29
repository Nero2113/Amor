"use client";

import Link from "next/link";
import { useState } from "react";
import app from "@/content/app.json";
import { timeLeft } from "@/lib/chats/time";

const X = app.chats.clock;

/** A new match's 72-hour clock, above an empty chat. Amor Plus can add 24 hours, once. */
export function MatchClock({
  expiresAt,
  now,
  extended,
  plus,
  onExtend,
}: {
  expiresAt: string;
  now: Date;
  extended: boolean;
  plus: boolean;
  onExtend?: () => Promise<string | null>;
}) {
  const [until, setUntil] = useState(expiresAt);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const left = timeLeft(until, now);
  if (!left) return null;
  return (
    <div
      data-testid="match-clock"
      className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[4px] bg-[#FFE7B8] px-3 py-2 shadow-[0_2px_6px_rgba(46,10,20,0.1)] lg:mx-16"
    >
      <p className="text-label-m text-ink">{X.left.replace("{left}", left)}</p>
      {done ? (
        <p role="status" className="text-label-s text-ink-brand">
          {X.extended}
        </p>
      ) : extended ? null : plus && onExtend ? (
        <button
          type="button"
          onClick={() => {
            setError(false);
            void onExtend()
              .then((t) => {
                if (!t) return setError(true);
                setUntil(t);
                setDone(true);
              })
              .catch(() => setError(true));
          }}
          className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-label-m text-on-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {X.extend}
        </button>
      ) : (
        <Link
          href="/plus?from=extend"
          className="inline-flex min-h-11 items-center text-label-s text-ink-brand underline decoration-dashed underline-offset-4"
        >
          {X.withPlus}
        </Link>
      )}
      {error && (
        <p role="alert" className="w-full text-body-s text-danger">
          {X.failed}
        </p>
      )}
    </div>
  );
}
