"use client";

import { useMemo, useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type {
  Application,
  EventFields,
  OrgEvent,
  OrganiseActions,
  OrganiserStatus,
} from "@/lib/organise/types";
import { Poster } from "./Poster";

const O = app.organise;
type Area = { id: number; name: string };
const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m";
const HOUR = 60 * 60 * 1000;
const lagosDate = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);
const timeLabel = (m: number) => {
  const h = Math.floor(m / 60);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
};

/**
 * Design: Organise (organisers' own area, no dating profile needed). Apply; then your events as
 * tickets with their check-in code, a new code, the door poster, and the check-in count after the event.
 */
export function Organise({
  initialStatus,
  initialEvents,
  areas,
  actions,
  now,
  previewApprove,
}: {
  initialStatus: OrganiserStatus;
  initialEvents: OrgEvent[];
  areas: Area[];
  actions: OrganiseActions;
  now: string;
  /** Design previews only: a button that approves the application on screen. */
  previewApprove?: () => void;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [events, setEvents] = useState(initialEvents);
  const [editing, setEditing] = useState<OrgEvent | "new" | null>(null);
  const [poster, setPoster] = useState<OrgEvent | null>(null);
  const [error, setError] = useState<string>();
  const refresh = async () => {
    setStatus(await actions.status());
    setEvents(await actions.events());
  };

  if (!status || status.status === "declined" || status.status === "removed")
    return (
      <ApplyForm
        note={
          status?.status === "declined"
            ? O.declined.replace("{reason}", status.reason ?? "")
            : status?.status === "removed"
              ? O.removed.replace("{reason}", status.reason ?? "")
              : undefined
        }
        canApply={status?.status !== "removed"}
        onApply={async (a) => {
          const r = await actions.apply(a);
          if (!r.error) await refresh();
          return r;
        }}
      />
    );
  if (status.status === "pending")
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-heading-l text-ink">{O.applyTitle}</h1>
        <p className="w-fit -rotate-1 rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-body-m text-ink shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
          {O.pending}
        </p>
        {previewApprove && (
          <Button
            type="button"
            variant="ghost"
            className="w-fit"
            onClick={() => void (previewApprove(), refresh())}
          >
            Preview: approve
          </Button>
        )}
      </div>
    );
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-heading-l text-ink">{O.title}</h1>
          <h2 className="text-heading-m text-ink">{O.eventsTitle}</h2>
        </div>
        <Button type="button" variant="gold" onClick={() => setEditing("new")}>
          + {O.newEvent}
        </Button>
      </div>
      <p className="text-body-s text-ink-muted">{O.ownNote}</p>
      <FormError message={error} />
      {events.length === 0 ? (
        <p className="text-body-m text-ink-muted">{O.noEvents}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {events.map((e, i) => (
            <li
              key={e.id}
              data-testid="org-event"
              className={cn(
                "relative flex flex-col gap-2 rounded-[4px] border-l-8 bg-surface p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]",
                e.status === "cancelled" ? "border-line opacity-70" : "border-accent",
                i % 2 ? "rotate-[0.4deg]" : "-rotate-[0.4deg]",
              )}
            >
              <p className="text-label-l text-ink">{e.name}</p>
              <p className="text-body-s text-ink-muted">
                {e.venue} · {e.area} · {lagosLabel(e.startsAt)}
              </p>
              {e.status === "cancelled" ? (
                <p className="text-label-m text-ink-muted">{O.cancelled}</p>
              ) : (
                <>
                  <p className="text-label-s text-ink-muted">{O.code}</p>
                  <p
                    data-testid="event-code"
                    className="w-fit rounded-[3px] bg-app px-3 py-1 font-mono text-heading-m tracking-[0.2em] text-ink"
                  >
                    {e.code}
                  </p>
                </>
              )}
              <p className="text-body-s text-ink">
                {e.checkins === null
                  ? O.checkinsLater
                  : O.checkins.replace("{n}", String(e.checkins))}
              </p>
              {e.status === "live" && (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" onClick={() => setPoster(e)}>
                    {O.poster}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    title={O.newCodeHint}
                    onClick={() =>
                      void actions.newCode(e.id).then((r) => {
                        if (r.error) setError(r.error);
                        else void refresh();
                      })
                    }
                  >
                    {O.newCode}
                  </Button>
                  {/* Check-in opens an hour before the start: from then on the event is fixed. */}
                  {Date.parse(e.startsAt) - HOUR > Date.parse(now) && (
                    <Button type="button" variant="ghost" onClick={() => setEditing(e)}>
                      {O.edit}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      void actions.cancel(e.id).then((r) => {
                        if (r.error) setError(r.error);
                        else void refresh();
                      })
                    }
                  >
                    {O.cancel}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <EventForm
        key={editing === "new" ? "new" : (editing?.id ?? "none")}
        event={editing}
        areas={areas}
        now={now}
        onClose={() => setEditing(null)}
        onSave={async (f) => {
          const r = await actions.save(editing && editing !== "new" ? editing.id : null, f);
          if (!r.error) {
            setEditing(null);
            await refresh();
          }
          return r;
        }}
      />
      <Sheet open={!!poster} onClose={() => setPoster(null)} label={O.poster}>
        <div className="px-5 pt-12 pb-6">{poster && <Poster event={poster} />}</div>
      </Sheet>
    </div>
  );
}

function ApplyForm({
  note,
  canApply,
  onApply,
}: {
  note?: string;
  canApply: boolean;
  onApply: (a: Application) => Promise<{ ok?: true; error?: string }>;
}) {
  const [a, setA] = useState<Application>({
    name: "",
    organisation: "",
    phone: "",
    link: "https://",
    note: "",
  });
  const [error, setError] = useState<string>();
  const field = (k: keyof Application, label: string, hint?: string) => (
    <label className="flex flex-col gap-1 text-label-m text-ink">
      {label}
      {k === "note" ? (
        <textarea
          className={cn(input, "py-2")}
          rows={3}
          maxLength={300}
          value={a[k]}
          onChange={(e) => setA((x) => ({ ...x, [k]: e.target.value }))}
        />
      ) : (
        <input
          className={input}
          value={a[k]}
          type={k === "phone" ? "tel" : k === "link" ? "url" : "text"}
          onChange={(e) => setA((x) => ({ ...x, [k]: e.target.value }))}
        />
      )}
      {hint && <span className="text-body-s text-ink-muted">{hint}</span>}
    </label>
  );
  return (
    <form
      className="flex max-w-[36rem] flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        void onApply(a).then((r) => r.error && setError(r.error));
      }}
    >
      <h1 className="text-heading-l text-ink">{O.applyTitle}</h1>
      <p className="text-body-m text-ink-muted">{O.applyLead}</p>
      {note && <p className="rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink">{note}</p>}
      {canApply && (
        <>
          {field("name", O.fields.name)}
          {field("organisation", O.fields.organisation)}
          {field("phone", O.fields.phone)}
          {field("link", O.fields.link, O.fields.linkHint)}
          {field("note", O.fields.note)}
          <FormError message={error} />
          <Button type="submit" className="self-start">
            {O.apply}
          </Button>
        </>
      )}
    </form>
  );
}

function EventForm({
  event,
  areas,
  now,
  onClose,
  onSave,
}: {
  event: OrgEvent | "new" | null;
  areas: Area[];
  now: string;
  onClose: () => void;
  onSave: (f: EventFields) => Promise<{ ok?: true; error?: string }>;
}) {
  const existing = event && event !== "new" ? event : null;
  const days = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    for (let i = 0; i < 90; i++) {
      const d = lagosDate(new Date(Date.parse(now) + i * 24 * HOUR));
      out.push({
        value: d,
        label: lagosLabel(new Date(`${d}T12:00:00+01:00`).toISOString()).split(",")[0]!,
      });
    }
    return out;
  }, [now]);
  const startOf = (iso: string) => {
    const l = new Date(Date.parse(iso) + HOUR);
    return { day: l.toISOString().slice(0, 10), minutes: l.getUTCHours() * 60 + l.getUTCMinutes() };
  };
  const first = existing
    ? startOf(existing.startsAt)
    : { day: days[1]?.value ?? "", minutes: 20 * 60 };
  const [f, setF] = useState({
    name: existing?.name ?? "",
    venue: existing?.venue ?? "",
    areaId: existing?.areaId ?? areas[0]?.id ?? 0,
    day: first.day,
    minutes: first.minutes,
    hours: existing
      ? Math.round((Date.parse(existing.endsAt) - Date.parse(existing.startsAt)) / HOUR)
      : 4,
    link: existing?.link ?? "https://",
    description: existing?.description ?? "",
  });
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof f, v: string | number) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Sheet open={!!event} onClose={onClose} label={O.form.title}>
      <form
        className="flex flex-col gap-3 px-5 pt-12 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          const hh = String(Math.floor(f.minutes / 60)).padStart(2, "0");
          const mm = String(f.minutes % 60).padStart(2, "0");
          const start = new Date(`${f.day}T${hh}:${mm}:00+01:00`);
          void onSave({
            name: f.name,
            venue: f.venue,
            areaId: Number(f.areaId),
            startsAt: start.toISOString(),
            endsAt: new Date(start.getTime() + f.hours * HOUR).toISOString(),
            link: f.link,
            description: f.description,
          }).then((r) => r.error && setError(r.error));
        }}
      >
        <h2 className="text-heading-m text-ink">{O.form.title}</h2>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {O.form.name}
          <input
            className={input}
            maxLength={80}
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {O.form.venue}
            <input
              className={input}
              maxLength={80}
              value={f.venue}
              onChange={(e) => set("venue", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {O.form.area}
            <select
              className={input}
              value={f.areaId}
              onChange={(e) => set("areaId", Number(e.target.value))}
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {O.form.date}
            <select className={input} value={f.day} onChange={(e) => set("day", e.target.value)}>
              {days.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {O.form.start}
            <select
              className={input}
              value={f.minutes}
              onChange={(e) => set("minutes", Number(e.target.value))}
            >
              {Array.from({ length: 48 }, (_, i) => i * 30).map((m) => (
                <option key={m} value={m}>
                  {timeLabel(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {O.form.length}
            <select
              className={input}
              value={f.hours}
              onChange={(e) => set("hours", Number(e.target.value))}
            >
              {Array.from({ length: 18 }, (_, i) => i + 1).map((h) => (
                <option key={h} value={h}>
                  {O.form.hours.replace("{n}", String(h))}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {O.form.link}
          <input
            className={input}
            type="url"
            value={f.link}
            onChange={(e) => set("link", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {O.form.description}
          <textarea
            className={cn(input, "py-2")}
            rows={3}
            maxLength={300}
            value={f.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </label>
        <FormError message={error} />
        <Button type="submit" className="self-end">
          {O.form.save}
        </Button>
      </form>
    </Sheet>
  );
}
