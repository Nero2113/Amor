"use client";

import { useRef, useState, type ReactNode } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { Poster } from "@/components/organise/Poster";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { doorLinkOpen } from "@/lib/events/door-window";
import { categoryLabel, priceLabel } from "@/lib/events/format";
import type { EventStats as Stats, TicketActions } from "@/lib/events/studio-actions";
import { saveEventTickets } from "@/lib/events/tickets";
import type { OrgEvent, OrganiseActions, OrganiserStatus } from "@/lib/organise/types";
import type { Payouts } from "@/lib/organisers/payout-account";
import { payoutLine, type EventPayout } from "@/lib/organisers/payout-line";
import type { MediaActions, MediaResult, StudioMedia } from "@/lib/studio/types";
import { createBrowserClient } from "@/lib/supabase/browser";
import { ApplyForm } from "./ApplyForm";
import { DecisionNotice } from "./DecisionNotice";
import { DoorLink } from "./DoorLink";
import { EventSheet, type PickedFiles } from "./EventSheet";
import { EventStats } from "./EventStats";

const O = app.organise;
const S = app.studio;
type Area = { id: number; name: string; cityId?: string };
const HOUR = 60 * 60 * 1000;

/** Trailers go straight from the phone to storage, then the server checks them. */
async function uploadTrailer(
  media: MediaActions,
  eventId: string,
  file: File,
): Promise<MediaResult> {
  const start = await media.startTrailer(eventId, file.size);
  if (start.error || !start.path || !start.token) return { error: start.error ?? S.media.failed };
  const up = await createBrowserClient()
    .storage.from("event-media")
    .uploadToSignedUrl(start.path, start.token, file, { contentType: file.type || "video/mp4" });
  if (up.error) return { error: S.media.failed };
  return media.finishTrailer(eventId, start.path);
}

function MediaChips({ items }: { items: StudioMedia[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1">
      {items.map((m) => {
        const kind = m.kind === "poster" ? S.chips.poster : S.chips.trailer;
        const text = S.chips[m.status].replace("{kind}", kind).replace("{reason}", m.reason ?? "");
        return (
          <li
            key={m.id}
            className={cn(
              "w-fit rounded-[3px] px-2 py-0.5 text-label-s",
              m.status === "approved"
                ? "bg-[#DDF2E3] text-ink"
                : m.status === "declined"
                  ? "bg-[#FFD9CC] text-ink"
                  : "bg-[#FFE7B8] text-ink",
            )}
          >
            {text}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Design: Organiser Studio (organisers' own space, no dating profile needed). Apply; then your
 * events with their poster/trailer checks, check-in code, door sign, and check-ins after the event.
 */
export function Studio({
  initialStatus,
  initialEvents,
  initialMedia,
  areas,
  actions,
  media,
  onSeen,
  now,
  previewApprove,
  uploadTrailerOverride,
  payouts,
  team,
  helping,
  tickets,
  stats,
  money,
}: {
  initialStatus: OrganiserStatus;
  initialEvents: OrgEvent[];
  initialMedia: StudioMedia[];
  areas: Area[];
  actions: OrganiseActions;
  media: MediaActions & { list: () => Promise<StudioMedia[]> };
  onSeen: () => Promise<void>;
  now: string;
  /** Design previews only: a button that approves the application on screen. */
  previewApprove?: () => void;
  /** The "Getting paid" card, shown to approved organisers. */
  payouts?: ReactNode;
  /** The "Your team" card, shown to approved organisers. */
  team?: ReactNode;
  /** "Events I help with", for anyone on an organiser's team. */
  helping?: ReactNode;
  /** Selling tickets on Amor; absent in design previews. */
  tickets?: TicketActions;
  /** Each event's numbers; absent in design previews. */
  stats?: (eventId: string) => Promise<Stats | null>;
  /** Ticket money held for each paid event, or paid out; absent until the database has it. */
  money?: { events: Record<string, EventPayout>; account: Payouts | null };
  /** Design previews only: trailers don't go to storage. */
  uploadTrailerOverride?: (eventId: string, file: File) => Promise<MediaResult>;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [events, setEvents] = useState(initialEvents);
  const [items, setItems] = useState(initialMedia);
  const [editing, setEditing] = useState<OrgEvent | "new" | null>(null);
  const [poster, setPoster] = useState<OrgEvent | null>(null);
  const [error, setError] = useState<string>();
  // The event this sheet has already saved: if its tickets then fail, trying again edits it.
  const savedId = useRef<string | null>(null);
  const refresh = async () => {
    setStatus(await actions.status());
    setEvents(await actions.events());
    setItems(await media.list());
  };
  const notice = status && <DecisionNotice status={status} onSeen={onSeen} showOpen={false} />;

  if (!status || status.status === "declined" || status.status === "removed")
    return (
      <div className="flex flex-col gap-5">
        {notice}
        {helping}
        <ApplyForm
          note={
            status?.status === "declined" && !status.unseen
              ? O.declined.replace("{reason}", status.reason ?? "")
              : status?.status === "removed" && !status.unseen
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
      </div>
    );
  if (status.status === "pending")
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-heading-l text-ink">{O.applyTitle}</h1>
        <p className="w-fit -rotate-1 rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-body-m text-ink shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
          {O.pending}
        </p>
        {helping}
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

  const sorted = [...events].sort((a, b) => {
    const pa = a.status === "cancelled" || Date.parse(a.endsAt) < Date.parse(now);
    const pb = b.status === "cancelled" || Date.parse(b.endsAt) < Date.parse(now);
    if (pa !== pb) return pa ? 1 : -1;
    return pa
      ? Date.parse(b.startsAt) - Date.parse(a.startsAt)
      : Date.parse(a.startsAt) - Date.parse(b.startsAt);
  });
  return (
    <div className="flex flex-col gap-5">
      {notice}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-heading-l text-ink">{S.title}</h1>
          <h2 className="text-heading-m text-ink">{O.eventsTitle}</h2>
        </div>
        <Button type="button" variant="gold" onClick={() => setEditing("new")}>
          + {O.newEvent}
        </Button>
      </div>
      <p className="text-body-s text-ink-muted">{O.ownNote}</p>
      {payouts}
      {team}
      {helping}
      <FormError message={error} />
      {sorted.length === 0 ? (
        <p className="text-body-m text-ink-muted">{O.noEvents}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sorted.map((e, i) => (
            <li
              key={e.id}
              data-testid="org-event"
              className={cn(
                "relative flex flex-col gap-2 rounded-[4px] border-l-8 bg-surface p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]",
                e.status === "cancelled" ? "border-line opacity-70" : "border-accent",
                i % 2 ? "rotate-[0.4deg]" : "-rotate-[0.4deg]",
              )}
            >
              <p className="text-label-s text-ink-muted">
                {[categoryLabel(e.category), priceLabel(e.priceNaira)].filter(Boolean).join(" · ")}
              </p>
              <p className="text-label-l text-ink">{e.name}</p>
              <p className="text-body-s text-ink-muted">
                {e.venue} · {e.area} · {lagosLabel(e.startsAt)}
              </p>
              <MediaChips items={items.filter((m) => m.eventId === e.id)} />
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
                  {doorLinkOpen(e.startsAt, e.endsAt, now) && <DoorLink event={e} />}
                  <Button type="button" variant="secondary" onClick={() => setPoster(e)}>
                    {O.poster}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    title={O.newCodeHint}
                    onClick={() =>
                      void actions
                        .newCode(e.id)
                        .then((r) => (r.error ? setError(r.error) : void refresh()))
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
                  {/* Once it has ended it took place: nothing to cancel (and its money is the organiser's). */}
                  {Date.parse(e.endsAt) > Date.parse(now) && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        void actions
                          .cancel(e.id)
                          .then((r) => (r.error ? setError(r.error) : void refresh()))
                      }
                    >
                      {O.cancel}
                    </Button>
                  )}
                </div>
              )}
              {money?.events[e.id] && (
                <p
                  data-testid="event-payout"
                  className={cn(
                    "w-fit rounded-[3px] px-2 py-1 text-label-m text-ink",
                    money.events[e.id]!.status === "sent"
                      ? "bg-[#DDF2E3]"
                      : money.events[e.id]!.status === "failed"
                        ? "bg-[#FFD9CC]"
                        : "bg-[#FFE7B8]",
                  )}
                >
                  {payoutLine(money.events[e.id]!, money.account)}
                </p>
              )}
              {stats && <EventStats eventId={e.id} eventName={e.name} load={stats} />}
            </li>
          ))}
        </ul>
      )}
      <EventSheet
        key={editing === "new" ? "new" : (editing?.id ?? "none")}
        event={editing}
        areas={areas}
        now={now}
        media={editing && editing !== "new" ? items.filter((m) => m.eventId === editing.id) : []}
        tickets={tickets}
        onClose={() => {
          setEditing(null);
          if (savedId.current) void refresh();
          savedId.current = null;
        }}
        onPublish={async (f, files: PickedFiles, plan) => {
          const id = editing && editing !== "new" ? editing.id : savedId.current;
          // Taking tickets off goes first: it's refused once any have sold.
          if (id && plan && !plan.sell && tickets) {
            const r = await saveEventTickets(tickets, id, plan);
            if (r.part) return { error: r.error || S.tickets.errors.failed };
          }
          const saved = await actions.save(id, f);
          if (saved.error || !saved.id) return { error: saved.error ?? O.failed };
          savedId.current = saved.id;
          const problems: string[] = [];
          if (files.poster) {
            const form = new FormData();
            form.set("poster", files.poster);
            const r = await media.uploadPoster(saved.id, form);
            if (r.error) problems.push(r.error);
          }
          if (files.trailer) {
            const r = await (
              uploadTrailerOverride ?? ((id, file) => uploadTrailer(media, id, file))
            )(saved.id, files.trailer);
            if (r.error) problems.push(r.error);
          }
          // Last, so the poster and trailer are up even if the tickets aren't; the sheet stays to retry.
          if (plan?.sell && tickets) {
            const r = await saveEventTickets(tickets, saved.id, plan);
            if (r.part) {
              const reason = r.error || S.tickets.errors.failed;
              problems.unshift(S.tickets.notSaved[r.part].replace("{reason}", reason));
              return { error: problems.join(" ") };
            }
          }
          savedId.current = null;
          setEditing(null);
          await refresh();
          if (problems.length) setError(problems.join(" "));
          return {};
        }}
      />
      <Sheet open={!!poster} onClose={() => setPoster(null)} label={O.poster}>
        <div className="px-5 pt-12 pb-6">{poster && <Poster event={poster} />}</div>
      </Sheet>
    </div>
  );
}
