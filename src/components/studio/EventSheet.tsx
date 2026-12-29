"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { EventView } from "@/components/events/EventView";
import { FormError } from "@/components/onboarding/SubmitButton";
import { AreaOptions } from "@/components/ui/AreaOptions";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { CATEGORIES, categoryLabel } from "@/lib/events/format";
import type { TicketActions } from "@/lib/events/studio-actions";
import {
  blankType,
  linkOnMode,
  loadTickets,
  lowestNaira,
  promoRows,
  promosPayload,
  shownLink,
  ticketPlan,
  typeRows,
  typesPayload,
  type PromoRow,
  type TicketPlan,
  type TicketSetup,
  type TicketStatus,
  type TypeRow,
} from "@/lib/events/tickets";
import type { EventFields, OrgEvent } from "@/lib/organise/types";
import { eventsLink } from "@/lib/site/urls";
import type { StudioMedia } from "@/lib/studio/types";
import { PromosEditor } from "./PromosEditor";
import { TicketTypesEditor } from "./TicketTypesEditor";

const O = app.organise;
const S = app.studio;
type Area = { id: number; name: string; cityId?: string };
export type PickedFiles = { poster: File | null; trailer: File | null };
type Mode = "free" | "sell" | "link";

const input =
  "min-h-11 rounded-md border border-line bg-app px-3 text-body-m disabled:text-ink-muted";
const HOUR = 60 * 60 * 1000;
const lagosDate = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(d);
const timeLabel = (m: number) => {
  const h = Math.floor(m / 60);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
};
const num = (v: string) => (v.trim() === "" ? null : Number(v));

/** A local preview link for a picked file, released when it changes. */
function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

/**
 * New or edited event, in 4 steps: Basics, Look (poster and trailer), Details, Preview. Media is
 * uploaded after the event is saved, and waits for staff before members see it.
 */
export function EventSheet({
  event,
  areas,
  now,
  media,
  tickets,
  coHost = false,
  onClose,
  onPublish,
}: {
  event: OrgEvent | "new" | null;
  areas: Area[];
  now: string;
  media: StudioMedia[];
  /** Absent in design previews: no tickets on Amor there. */
  tickets?: TicketActions;
  /** A co-host editing: the date, time, venue, poster, trailer and bank account are the organiser's. */
  coHost?: boolean;
  onClose: () => void;
  onPublish: (f: EventFields, files: PickedFiles, plan?: TicketPlan) => Promise<{ error?: string }>;
}) {
  const existing = event && event !== "new" ? event : null;
  // Moving an event opens refunds, so a co-host saves these exactly as they are.
  const fixed = coHost ? existing : null;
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
  const [step, setStep] = useState(1);
  const [f, setF] = useState({
    name: existing?.name ?? "",
    category: existing?.category ?? "party",
    venue: existing?.venue ?? "",
    // No default: a neighbourhood picked for you (the first, Agege) is easy to miss.
    areaId: existing?.areaId ?? 0,
    day: first.day,
    minutes: first.minutes,
    hours: existing
      ? Math.round((Date.parse(existing.endsAt) - Date.parse(existing.startsAt)) / HOUR)
      : 4,
    link: existing ? shownLink(existing.link, eventsLink()) : "https://",
    description: existing?.description ?? "",
    mode: ((existing?.priceNaira ?? 0) > 0 ? "link" : "free") as Mode,
    amount: existing?.priceNaira ? String(existing.priceNaira) : "",
    dressCode: existing?.dressCode ?? "",
    ageMin: existing?.ageMin != null ? String(existing.ageMin) : "",
    ageMax: existing?.ageMax != null ? String(existing.ageMax) : "",
    capacity: existing?.capacity != null ? String(existing.capacity) : "",
  });
  const [files, setFiles] = useState<PickedFiles>({ poster: null, trailer: null });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const posterUrl = useObjectUrl(files.poster);
  const trailerUrl = useObjectUrl(files.trailer);
  const [ticketStatus, setTicketStatus] = useState<TicketStatus>("off");
  const [saved, setSaved] = useState<TicketSetup | null>(null);
  const [types, setTypes] = useState<TypeRow[]>(() => [blankType("first")]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  // An event being edited may already sell on Amor: don't let it be saved before we know.
  const [loading, setLoading] = useState(!!existing && !!tickets);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // This sheet has tried to save tickets (some may have landed even if it then failed).
  const [tried, setTried] = useState(false);
  const open = !!event;
  const eventId = existing?.id;
  useEffect(() => {
    if (!open || !tickets) return;
    let live = true;
    void loadTickets(tickets, eventId).then(({ status, setup, failed }) => {
      if (!live) return;
      setTicketStatus(status);
      setFailed(failed);
      if (setup) {
        setSaved(setup);
        setPromos(promoRows(setup.promos));
        if (setup.types.length) {
          setTypes(typeRows(setup.types));
          setF((x) => ({ ...x, mode: "sell" }));
        }
      }
      setLoading(false);
    });
    return () => {
      live = false;
    };
    // Once per opening (and per retry): a page refresh hands down new action objects, which must not undo typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, eventId, attempt]);
  // Editing without knowing what the event sells could strip or replace its tickets: wait, or retry.
  const blocked = loading || (failed && !!existing);
  const selling = f.mode === "sell";
  const hadTickets = !!saved?.types.length;
  const current = (k: "poster" | "trailer") => media.find((m) => m.kind === k);
  const set = (k: keyof typeof f, v: string | number | boolean) => setF((x) => ({ ...x, [k]: v }));

  const fields = (): EventFields => {
    const hh = String(Math.floor(f.minutes / 60)).padStart(2, "0");
    const mm = String(f.minutes % 60).padStart(2, "0");
    const start = new Date(`${f.day}T${hh}:${mm}:00+01:00`);
    return {
      name: f.name.trim(),
      venue: f.venue.trim(),
      areaId: Number(f.areaId),
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + f.hours * HOUR).toISOString(),
      link: linkOnMode(f.link.trim(), selling),
      ...(selling && { sellOnAmor: true }),
      description: f.description.trim(),
      category: f.category,
      priceNaira: selling ? lowestNaira(types) : f.mode === "link" ? num(f.amount) : 0,
      dressCode: f.dressCode.trim() || null,
      ageMin: num(f.ageMin),
      ageMax: num(f.ageMax),
      capacity: num(f.capacity),
      ...(fixed && {
        venue: fixed.venue,
        areaId: fixed.areaId,
        startsAt: fixed.startsAt,
        endsAt: fixed.endsAt,
      }),
    };
  };
  const stepProblem = (): string | undefined => {
    const x = fields();
    if (step === 1 && (!x.name || !x.venue)) return O.form.invalid;
    if (step === 1 && !x.areaId) return O.form.needArea;
    if (step === 3) {
      const bad = (n: number | null, lo: number, hi: number) =>
        n !== null && (!Number.isInteger(n) || n < lo || n > hi);
      if (selling && !typesPayload(types, x.startsAt)) return S.tickets.errors.checkTypes;
      if (selling && !promosPayload(promos)) return S.tickets.errors.checkPromos;
      if (
        (!/^https:\/\//.test(x.link) && !(selling && !x.link)) ||
        (f.mode === "link" && (x.priceNaira === null || bad(x.priceNaira, 1, 1_000_000)))
      )
        return O.form.invalid;
      if (bad(x.ageMin, 18, 99) || bad(x.ageMax, 18, 99) || bad(x.capacity, 1, 10_000))
        return O.form.invalid;
      if (x.ageMin !== null && x.ageMax !== null && x.ageMin > x.ageMax) return O.form.invalid;
    }
  };
  const plan = (): TicketPlan | undefined =>
    ticketStatus === "off"
      ? undefined
      : ticketPlan(
          selling,
          tried || hadTickets || !!saved?.promos.length,
          typesPayload(types, fields().startsAt) ?? [],
          promosPayload(promos, saved?.promos) ?? [],
        );
  const modes: Mode[] =
    ticketStatus === "off" || ticketStatus === "error"
      ? ["free", "link"]
      : ["free", "sell", "link"];
  // Selling needs a bank account for the money (unless this event already sells).
  const locked = ticketStatus === "no-payouts" && !hadTickets;
  const area = areas.find((a) => a.id === Number(f.areaId))?.name ?? "";
  const label = (text: string, control: ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-label-m text-ink">
        {text}
        {control}
      </label>
      {hint && <span className="text-body-s text-ink-muted">{hint}</span>}
    </div>
  );
  return (
    <Sheet open={!!event} onClose={onClose} label={O.form.title}>
      <form
        className="flex flex-col gap-3 px-5 pt-12 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          const problem = stepProblem();
          if (problem) return setError(problem);
          setError(undefined);
          if (step < 4) return setStep(step + 1);
          setBusy(true);
          const tickets = plan();
          if (tickets?.sell) setTried(true);
          void onPublish(fields(), files, tickets).then((r) => {
            setBusy(false);
            if (r.error) setError(r.error);
          });
        }}
      >
        <h2 className="text-heading-m text-ink">{O.form.title}</h2>
        <ol className="flex gap-1.5" aria-label={S.stepOf.replace("{n}", String(step))}>
          {(["basics", "look", "details", "preview"] as const).map((k, i) => (
            <li
              key={k}
              aria-current={i + 1 === step ? "step" : undefined}
              className={cn(
                "flex-1 rounded-full px-2 py-1 text-center text-label-s",
                i + 1 === step
                  ? "bg-brand text-on-brand"
                  : i + 1 < step
                    ? "bg-[#FFE7B8] text-ink"
                    : "bg-app text-ink-muted",
              )}
            >
              {S.steps[k]}
            </li>
          ))}
        </ol>
        <p className="text-body-s text-ink-muted">{S.stepOf.replace("{n}", String(step))}</p>

        {step === 1 && (
          <>
            {label(
              O.form.name,
              <input
                className={input}
                maxLength={80}
                value={f.name}
                onChange={(e) => set("name", e.target.value)}
              />,
            )}
            {label(
              S.form.category,
              <select
                className={input}
                value={f.category}
                onChange={(e) => set("category", e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>,
            )}
            <fieldset disabled={!!fixed} className="flex min-w-0 flex-col gap-3">
              {fixed && <p className="text-body-s text-ink-muted">{S.helping.fixedNote}</p>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {label(
                  O.form.venue,
                  <input
                    className={input}
                    maxLength={80}
                    value={f.venue}
                    onChange={(e) => set("venue", e.target.value)}
                  />,
                )}
                {label(
                  O.form.area,
                  <select
                    className={input}
                    value={f.areaId || ""}
                    onChange={(e) => set("areaId", Number(e.target.value))}
                  >
                    <option value="" disabled>
                      {O.form.chooseArea}
                    </option>
                    <AreaOptions areas={areas} />
                  </select>,
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {label(
                  O.form.date,
                  <select
                    className={input}
                    value={f.day}
                    onChange={(e) => set("day", e.target.value)}
                  >
                    {days.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>,
                )}
                {label(
                  O.form.start,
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
                  </select>,
                )}
                {label(
                  O.form.length,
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
                  </select>,
                )}
              </div>
            </fieldset>
          </>
        )}

        {step === 2 && coHost && (
          <p className="text-body-s text-ink-muted">{S.helping.mediaNote}</p>
        )}

        {step === 2 && !coHost && (
          <>
            <p className="-rotate-[0.4deg] rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink">
              {S.form.checkNote}
            </p>
            {label(
              S.form.poster,
              <input
                className="text-body-s"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                onChange={(e) => setFiles((x) => ({ ...x, poster: e.target.files?.[0] ?? null }))}
              />,
              S.form.posterHint,
            )}
            {(posterUrl || current("poster")?.url) && (
              // eslint-disable-next-line @next/next/no-img-element -- a local preview of the picked file
              <img
                src={posterUrl ?? current("poster")!.url!}
                alt={S.form.poster}
                className="aspect-[4/5] w-40 rounded-[4px] object-cover shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
              />
            )}
            {label(
              S.form.trailer,
              <input
                className="text-body-s"
                type="file"
                accept="video/mp4,video/quicktime"
                onChange={(e) => setFiles((x) => ({ ...x, trailer: e.target.files?.[0] ?? null }))}
              />,
              S.form.trailerHint,
            )}
            {(trailerUrl || current("trailer")?.url) && (
              // eslint-disable-next-line jsx-a11y/media-has-caption -- the organiser's own trailer, before publishing
              <video
                src={trailerUrl ?? current("trailer")!.url!}
                controls
                playsInline
                preload="metadata"
                aria-label={S.chips.trailer}
                className="w-56 rounded-[4px] bg-black"
              />
            )}
          </>
        )}

        {step === 3 && (
          <>
            {label(
              O.form.description,
              <textarea
                className={cn(input, "py-2")}
                rows={4}
                maxLength={1000}
                value={f.description}
                onChange={(e) => set("description", e.target.value)}
              />,
              S.form.descriptionHint,
            )}
            {/* Disabled until we know whether it sells on Amor, so loading can't undo a choice. */}
            <fieldset disabled={blocked} className="flex min-w-0 flex-col gap-2">
              <legend className="text-label-m text-ink">{S.form.price}</legend>
              <div className="flex flex-wrap gap-x-4">
                {modes.map((mode) => (
                  <label
                    key={mode}
                    className={cn(
                      "flex min-h-11 items-center gap-2 text-body-m text-ink",
                      mode === "sell" && locked && "text-ink-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name="price"
                      checked={f.mode === mode}
                      disabled={mode === "sell" && locked}
                      onChange={() =>
                        setF((x) => ({ ...x, mode, link: linkOnMode(x.link, mode === "sell") }))
                      }
                      className="size-5 accent-[#6B1D2F]"
                    />
                    {mode === "free" ? S.form.free : mode === "sell" ? S.form.sell : S.form.paid}
                  </label>
                ))}
              </div>
              {locked && coHost && (
                <p className="text-body-s text-ink-muted">{S.helping.needPayouts}</p>
              )}
              {locked && !coHost && (
                <p className="text-body-s text-ink-muted">
                  {S.tickets.needPayouts}{" "}
                  <a
                    href="#payouts-title"
                    onClick={onClose}
                    className="inline-flex min-h-11 items-center text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
                  >
                    {S.tickets.addPayouts}
                  </a>
                </p>
              )}
              {f.mode === "link" &&
                label(
                  S.form.amount,
                  <input
                    className={input}
                    inputMode="numeric"
                    value={f.amount}
                    onChange={(e) => set("amount", e.target.value.replace(/[^0-9]/g, ""))}
                  />,
                )}
            </fieldset>
            {selling && (
              <>
                <p className="text-body-s text-ink-muted">{S.tickets.lead}</p>
                <TicketTypesEditor rows={types} onChange={setTypes} />
                <PromosEditor rows={promos} onChange={setPromos} />
              </>
            )}
            {label(
              selling ? S.form.sellLink : O.form.link,
              <input
                className={input}
                type="url"
                value={f.link}
                onChange={(e) => set("link", e.target.value)}
              />,
            )}
            {label(
              S.form.dressCode,
              <input
                className={input}
                maxLength={60}
                value={f.dressCode}
                onChange={(e) => set("dressCode", e.target.value)}
              />,
            )}
            <div className="grid grid-cols-2 gap-3">
              {label(
                S.form.ageMin,
                <input
                  className={input}
                  inputMode="numeric"
                  value={f.ageMin}
                  onChange={(e) => set("ageMin", e.target.value.replace(/[^0-9]/g, ""))}
                />,
              )}
              {label(
                S.form.ageMax,
                <input
                  className={input}
                  inputMode="numeric"
                  value={f.ageMax}
                  onChange={(e) => set("ageMax", e.target.value.replace(/[^0-9]/g, ""))}
                />,
              )}
            </div>
            {label(
              S.form.capacity,
              <input
                className={input}
                inputMode="numeric"
                value={f.capacity}
                onChange={(e) => set("capacity", e.target.value.replace(/[^0-9]/g, ""))}
              />,
              S.form.capacityHint,
            )}
          </>
        )}

        {step === 4 && (
          <EventView
            e={{
              ...fields(),
              ...(selling && { tickets: typesPayload(types, fields().startsAt) ?? [] }),
              area,
              posterUrl: posterUrl ?? current("poster")?.url ?? null,
              trailerUrl: trailerUrl ?? current("trailer")?.url ?? null,
            }}
          />
        )}

        {loading && (
          <p role="status" className="text-body-s text-ink-muted">
            {S.tickets.loading}
          </p>
        )}
        {failed && !loading && (
          <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-body-s text-ink">
              {existing ? S.tickets.loadFailed : S.tickets.loadFailedNew}
            </p>
            <Button
              type="button"
              variant="ghost"
              onClick={() => (setFailed(false), setLoading(true), setAttempt(attempt + 1))}
            >
              {S.tickets.retry}
            </Button>
          </div>
        )}
        <FormError message={error} />
        <div className="flex justify-between gap-2">
          {step > 1 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => (setError(undefined), setStep(step - 1))}
            >
              {S.back}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={busy || (blocked && step >= 3)}>
            {busy ? S.uploading : step < 4 ? S.next : existing ? S.saveChanges : S.publish}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
