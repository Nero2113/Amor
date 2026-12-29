"use client";

import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { doorLinkOpen } from "@/lib/events/door-window";
import {
  eventStatsAction,
  savePromosAction,
  saveTicketTypesAction,
  ticketSetupAction,
  type TicketActions,
} from "@/lib/events/studio-actions";
import { saveEventTickets, type TicketPlan } from "@/lib/events/tickets";
import { saveEventAction } from "@/lib/organise/actions";
import type { EventFields, OrgEvent } from "@/lib/organise/types";
import {
  addTeamMemberAction,
  leaveTeamAction,
  myTeamsAction,
  removeTeamMemberAction,
  type HelpingTeam,
  type TeamMember,
  type TeamRole,
} from "@/lib/organisers/team";
import { DoorLink } from "./DoorLink";
import { EventSheet } from "./EventSheet";
import { EventStats } from "./EventStats";

const O = app.organise;
const S = app.studio;
const HOUR = 60 * 60 * 1000;
const T = app.studio.team;
const H = app.studio.helping;
const input = "min-h-11 w-full rounded-md border border-line bg-app px-3 text-body-m text-ink";
const card =
  "flex max-w-[36rem] flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]";

/** Studio's "Your team": add accounts by email as door or co-host, and remove them. */
export function TeamCard({ initial }: { initial: TeamMember[] }) {
  const [team, setTeam] = useState(initial);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("door");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<{ team?: TeamMember[]; error?: string }>) => {
    setBusy(true);
    setError(undefined);
    setDone(false);
    const r = await work().catch(() => ({ team: undefined, error: T.failed }));
    if (r.team) setTeam(r.team);
    setError(r.error);
    setBusy(false);
    return !r.error;
  };

  return (
    <section aria-labelledby="team-title" className={card}>
      <h2 id="team-title" className="text-heading-m text-ink">
        {T.title}
      </h2>
      <p className="text-body-s text-ink-muted">{T.lead}</p>
      {team.length === 0 ? (
        <p className="text-body-m text-ink">{T.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {team.map((m) => (
            <li
              key={m.id}
              data-testid="team-member"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2"
            >
              <span className="min-w-0">
                <span className="block text-body-m break-all text-ink">{m.email}</span>
                <span className="block text-label-s text-ink-muted">{T.roles[m.role]}</span>
              </span>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                aria-label={T.removeLabel.replace("{email}", m.email)}
                onClick={() => void run(() => removeTeamMemberAction(m.id))}
              >
                {T.remove}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-col gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => addTeamMemberAction(email, role)).then((ok) => {
            if (!ok) return;
            setEmail("");
            setDone(true);
          });
        }}
      >
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {T.email}
          <input
            className={input}
            type="email"
            autoComplete="off"
            maxLength={254}
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {T.role}
          <select
            className={input}
            value={role}
            disabled={busy}
            onChange={(e) => setRole(e.target.value as TeamRole)}
          >
            <option value="door">{T.roles.door}</option>
            <option value="cohost">{T.roles.cohost}</option>
          </select>
        </label>
        <FormError message={error} />
        {done && (
          <p role="status" className="text-body-s text-ink">
            {T.added}
          </p>
        )}
        <Button type="submit" variant="secondary" className="self-start" disabled={busy || !email}>
          {T.add}
        </Button>
      </form>
    </section>
  );
}

/** Tickets for someone else's event: whether selling is possible is about the organiser's bank account. */
const coHostTickets = (eventId: string): TicketActions => ({
  status: async () => {
    const setup = await ticketSetupAction(eventId);
    return !setup ? "error" : setup.payouts_ready ? "ready" : "no-payouts";
  },
  setup: ticketSetupAction,
  saveTypes: saveTicketTypesAction,
  savePromos: savePromosAction,
});

/** A co-host's save: as the organiser's own, without the poster and trailer. */
async function saveAsCoHost(
  id: string,
  f: EventFields,
  plan: TicketPlan | undefined,
): Promise<{ error?: string }> {
  const tickets = coHostTickets(id);
  // Taking tickets off goes first: it's refused once any have sold.
  if (plan && !plan.sell) {
    const r = await saveEventTickets(tickets, id, plan);
    if (r.part) return { error: r.error || S.tickets.errors.failed };
  }
  const saved = await saveEventAction(id, f);
  if (saved.error) return { error: saved.error };
  if (plan?.sell) {
    const r = await saveEventTickets(tickets, id, plan);
    if (r.part) {
      const reason = r.error || S.tickets.errors.failed;
      return { error: S.tickets.notSaved[r.part].replace("{reason}", reason) };
    }
  }
  return {};
}

/**
 * Studio's "Events I help with", for anyone on an organiser's team. Co-hosts can edit an event and its tickets
 * (cancelling, the poster and the trailer stay with the organiser). Nothing if you're on no team.
 */
export function HelpingCard({
  initial,
  areas,
  now,
}: {
  initial: HelpingTeam[];
  areas: { id: number; name: string; cityId?: string }[];
  now: string;
}) {
  const [teams, setTeams] = useState(initial);
  const [editing, setEditing] = useState<OrgEvent | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (teams.length === 0) return null;

  const leave = async (organiser: string) => {
    setBusy(true);
    const r = await leaveTeamAction(organiser).catch(() => ({ error: H.failed }));
    if (!r.error) setTeams((all) => all.filter((t) => t.organiser !== organiser));
    setError(r.error);
    setBusy(false);
  };
  const close = () => {
    setEditing(null);
    // Some of a half-failed save may have landed.
    void myTeamsAction().then(setTeams);
  };

  return (
    <section aria-labelledby="helping-title" className={card}>
      <h2 id="helping-title" className="text-heading-m text-ink">
        {H.title}
      </h2>
      <FormError message={error} />
      {teams.map((t) => (
        <div key={t.organiser} className="flex flex-col gap-2 border-l-8 border-accent pl-3">
          <p className="text-label-l break-words text-ink">
            {t.organisation}{" "}
            <span className="text-label-s text-ink-muted">· {T.roles[t.role]}</span>
          </p>
          {t.events.length === 0 ? (
            <p className="text-body-s text-ink-muted">{H.noEvents}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {t.events.map((e) => (
                <li
                  key={e.id}
                  id={`helping-event-${e.id}`}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-body-m break-words text-ink">{e.name}</p>
                    <p className="text-body-s text-ink-muted">
                      {e.past && `${H.past} · `}
                      {e.venue} · {e.area} · {lagosLabel(e.startsAt)}
                    </p>
                  </div>
                  {!e.past && doorLinkOpen(e.startsAt, e.endsAt, now) && <DoorLink event={e} />}
                  {/* As for the organiser: fixed once check-in opens, an hour before the start. */}
                  {t.role === "cohost" &&
                    !e.past &&
                    Date.parse(e.startsAt) - HOUR > Date.parse(now) && (
                      <Button type="button" variant="secondary" onClick={() => setEditing(e)}>
                        {O.edit}
                      </Button>
                    )}
                  {t.role === "cohost" && (
                    <EventStats eventId={e.id} eventName={e.name} load={eventStatsAction} />
                  )}
                </li>
              ))}
            </ul>
          )}
          <Button
            type="button"
            variant="ghost"
            className="self-start"
            disabled={busy}
            onClick={() => void leave(t.organiser)}
          >
            {H.leave.replace("{organisation}", t.organisation)}
          </Button>
        </div>
      ))}
      {editing && (
        <EventSheet
          key={editing.id}
          coHost
          event={editing}
          areas={areas}
          now={now}
          media={[]}
          tickets={coHostTickets(editing.id)}
          onClose={close}
          onPublish={async (f, _files, plan) => {
            const r = await saveAsCoHost(editing.id, f, plan);
            if (!r.error) close();
            return r;
          }}
        />
      )}
    </section>
  );
}
