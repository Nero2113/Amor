"use client";

import { Fragment, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { EventStats as Stats } from "@/lib/events/studio-actions";
import { naira } from "@/lib/mixers/types";

const S = app.studio.stats;

/** "How it did", under an event: fetched each time it's opened. Counts only, never who. */
export function EventStats({
  eventId,
  eventName,
  load,
}: {
  eventId: string;
  eventName: string;
  load: (eventId: string) => Promise<Stats | null>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  // Undefined: loading. Null: couldn't load.
  const [stats, setStats] = useState<Stats | null>();
  // Closed and reopened quickly, an older answer can arrive last: only the newest counts.
  const latest = useRef(0);

  const toggle = () => {
    setOpen(!open);
    if (open) return;
    setStats(undefined);
    const request = ++latest.current;
    void load(eventId)
      .catch(() => null)
      .then((answer) => {
        if (request === latest.current) setStats(answer);
      });
  };
  const row = (label: string, value: string | number, hint?: string) => (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1">
      <dt className="text-body-s text-ink">
        {label}
        {hint && <span className="block text-label-s text-ink-muted">{hint}</span>}
      </dt>
      <dd className="text-right text-label-l text-ink">{value}</dd>
    </div>
  );

  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        type="button"
        variant="ghost"
        className="self-start"
        aria-expanded={open}
        aria-controls={id}
        aria-label={(open ? S.hideLabel : S.showLabel).replace("{event}", eventName)}
        onClick={toggle}
      >
        {open ? S.hide : S.show}
      </Button>
      <div id={id} role="region" aria-label={S.label.replace("{event}", eventName)} hidden={!open}>
        {stats === undefined ? (
          <p className="text-body-s text-ink-muted">{S.loading}</p>
        ) : stats === null ? (
          <p className="text-body-s text-ink-muted">{S.failed}</p>
        ) : (
          <>
            <dl className="flex flex-col">
              {row(S.views, stats.views, S.viewsHint)}
              {stats.types.map((t, i) => (
                <Fragment key={i}>{row(S.sold.replace("{type}", t.name), t.sold)}</Fragment>
              ))}
              {stats.types.length > 0 &&
                row(S.earnings, naira(stats.earnings_kobo), S.earningsHint)}
              {row(S.checkins, stats.checkins ?? S.later)}
              {row(
                S.matches,
                // Check-ins are held back until the end, and so are matches.
                stats.matches ?? (stats.checkins === null ? S.later : S.tooFew),
                S.matchesHint,
              )}
            </dl>
            <p className="pt-1 text-label-s text-ink-muted">{S.note}</p>
          </>
        )}
      </div>
    </div>
  );
}
