"use client";

import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import {
  addTeamMemberAction,
  leaveTeamAction,
  removeTeamMemberAction,
  type HelpingTeam,
  type TeamMember,
  type TeamRole,
} from "@/lib/organisers/team";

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

/** Studio's "Events I help with", for anyone on an organiser's team. Nothing if you're on none. */
export function HelpingCard({ initial }: { initial: HelpingTeam[] }) {
  const [teams, setTeams] = useState(initial);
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
                <li key={e.id}>
                  <p className="text-body-m break-words text-ink">{e.name}</p>
                  <p className="text-body-s text-ink-muted">
                    {e.venue} · {e.area} · {lagosLabel(e.startsAt)}
                  </p>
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
    </section>
  );
}
