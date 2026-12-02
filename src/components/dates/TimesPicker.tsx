"use client";

import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel, slotOptions, type DateTime } from "@/lib/dates/times";

const D = app.dates;
const HOUR = 60 * 60 * 1000;
const timeOf = (iso: string) => lagosLabel(iso).split(", ")[1]!;
const isLate = (iso: string) => new Date(new Date(iso).getTime() + HOUR).getUTCHours() >= 18;

/** Up to 3 times to offer: a day, a start (half hours, 07:00–22:00 Lagos) and a length. */
export function TimesPicker({
  value,
  onChange,
  now,
  name,
  daytimeFirst = false,
}: {
  value: DateTime[];
  onChange: (times: DateTime[]) => void;
  now: string;
  name: string;
  /** Either person can't stand late nights: daytime starts first, later ones marked. */
  daytimeFirst?: boolean;
}) {
  const id = useId();
  const days = useMemo(() => slotOptions(new Date(now)), [now]);
  const [day, setDay] = useState(0);
  const starts = useMemo(() => {
    const list = days[day]?.starts ?? [];
    return daytimeFirst ? [...list.filter((s) => !isLate(s)), ...list.filter(isLate)] : list;
  }, [days, day, daytimeFirst]);
  const [start, setStart] = useState<string>("");
  const [hours, setHours] = useState(2);
  const chosenStart = starts.includes(start) ? start : (starts[0] ?? "");
  const full = value.length >= 3;
  const duplicate = value.some((t) => t.startsAt === chosenStart);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-s text-ink-muted">{D.timesHint.replace("{name}", name)}</p>
      <div>
        <p id={`${id}-day`} className="mb-2 text-label-m text-ink">
          {D.dayLabel}
        </p>
        <ul aria-labelledby={`${id}-day`} className="flex gap-2 overflow-x-auto px-1 pb-2">
          {days.map((d, i) => (
            <li key={d.day} className="shrink-0">
              <button
                type="button"
                data-testid="day"
                aria-pressed={i === day}
                onClick={() => setDay(i)}
                className={cn(
                  "min-h-11 rounded-[3px] px-3 text-label-m shadow-[0_2px_6px_rgba(46,10,20,0.12)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  i === day ? "bg-ink-brand text-app" : "bg-surface text-ink",
                )}
              >
                {d.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {D.startLabel}
          <select
            value={chosenStart}
            onChange={(e) => setStart(e.target.value)}
            className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
          >
            {starts.map((s) => (
              <option key={s} value={s}>
                {timeOf(s)}
                {daytimeFirst && isLate(s) ? ` (${D.late})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {D.lengthLabel}
          <select
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
            className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
          >
            {[1, 2, 3, 4, 5, 6].map((h) => (
              <option key={h} value={h}>
                {h === 1 ? D.hour : D.hours.replace("{n}", String(h))}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          variant="secondary"
          disabled={full || duplicate || !chosenStart}
          onClick={() =>
            onChange(
              [
                ...value,
                {
                  startsAt: chosenStart,
                  endsAt: new Date(new Date(chosenStart).getTime() + hours * HOUR).toISOString(),
                },
              ].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
            )
          }
        >
          {D.addTime}
        </Button>
      </div>
      {full && <p className="text-body-s text-ink-muted">{D.maxTimes}</p>}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((t, i) => (
            <li
              key={t.startsAt}
              data-testid="chosen-time"
              className={cn(
                "flex items-center gap-2 rounded-[3px] py-1 pr-1 pl-3 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.12)]",
                i % 2 ? "rotate-[0.6deg] bg-[#FFD9CC]" : "-rotate-[0.6deg] bg-[#FFE7B8]",
              )}
            >
              {lagosLabel(t.startsAt)}
              <button
                type="button"
                aria-label={D.removeTime.replace("{time}", lagosLabel(t.startsAt))}
                onClick={() => onChange(value.filter((x) => x.startsAt !== t.startsAt))}
                className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-surface"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
