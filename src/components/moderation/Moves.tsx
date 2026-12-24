"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { AdminMove, MoveReason, MovesActions } from "@/lib/cities/types";

const M = app.moderation.moves;
const REASONS = app.settings.move.reasons;

/** Staff: members asking to move city, oldest first. Approve, or decline with a reason. */
export function Moves({ initial, actions }: { initial: AdminMove[]; actions: MovesActions }) {
  const [moves, setMoves] = useState(initial);
  const [declining, setDeclining] = useState<string | null>(null);
  const [reason, setReason] = useState<MoveReason>("not_confirmed");
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function decide(id: string, approve: boolean) {
    setBusy(true);
    const r = await actions.decide(id, approve, approve ? null : reason);
    setBusy(false);
    setDeclining(null);
    setNote(r.ok ? M.done : r.gone ? M.alreadyDecided : M.failed);
    if (r.ok || r.gone) setMoves((all) => all.filter((m) => m.id !== id));
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-heading-l text-ink">{M.title}</h1>
        <p className="mt-1 max-w-[44rem] text-body-m text-ink-muted">{M.lead}</p>
      </div>
      {note && (
        <p
          role="status"
          className="w-fit rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink"
        >
          {note}
        </p>
      )}
      {moves.length === 0 ? (
        <p className="text-body-m text-ink-muted">{M.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {moves.map((m) => (
            <li
              key={m.id}
              data-testid="move"
              className="flex flex-col gap-2 rounded-[4px] bg-surface p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-heading-m text-ink">{m.firstName}</h2>
                <span className="text-body-s text-ink-muted">{lagosLabel(m.createdAt)}</span>
              </div>
              <p className="text-body-m text-ink">
                {M.from.replace("{area}", m.fromArea ?? "?").replace("{city}", m.fromCity)} →{" "}
                <b>{M.to.replace("{area}", m.toArea).replace("{city}", m.toCity)}</b>
              </p>
              {m.note && (
                <p className="text-body-m break-words text-ink-muted">
                  {M.note.replace("{note}", m.note)}
                </p>
              )}
              <ul className="flex flex-wrap gap-2 text-label-s text-ink">
                <li className="rounded-full bg-app px-2">
                  {M.age.replace("{n}", String(m.accountAgeDays))}
                </li>
                {m.pastMoves > 0 && (
                  <li className="rounded-full bg-app px-2">
                    {M.past.replace("{n}", String(m.pastMoves))}
                  </li>
                )}
                {m.hasPlus && <li className="rounded-full bg-[#FFE7B8] px-2">{M.plus}</li>}
                {m.upcomingTickets > 0 && (
                  <li className="rounded-full bg-[#FFE7B8] px-2">
                    {m.upcomingTickets === 1
                      ? M.ticketsOne
                      : M.tickets.replace("{n}", String(m.upcomingTickets))}
                  </li>
                )}
              </ul>
              {declining === m.id ? (
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1 text-label-s text-ink-muted">
                    {M.reasonLabel}
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value as MoveReason)}
                      className="min-h-11 rounded-[3px] border-2 border-line-strong bg-surface px-3 text-body-m text-ink"
                    >
                      {(Object.keys(REASONS) as MoveReason[]).map((r) => (
                        <option key={r} value={r}>
                          {REASONS[r]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => decide(m.id, false)}
                  >
                    {M.confirmDecline}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setDeclining(null)}>
                    {app.moderation.cities.cancel}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => decide(m.id, true)}
                  >
                    {M.approve}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setDeclining(m.id)}>
                    {M.decline}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
