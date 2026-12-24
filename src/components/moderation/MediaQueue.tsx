"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { MediaQueueActions, QueueItem } from "@/lib/moderation/media-types";

const M = app.moderation.media;
const S = app.studio;

/** Staff: event posters and trailers waiting for a check, oldest first. */
export function MediaQueue({
  initial,
  actions,
}: {
  initial: QueueItem[];
  actions: MediaQueueActions;
}) {
  const [items, setItems] = useState(initial);
  const [declining, setDeclining] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string>();
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function decide(id: string, approve: boolean) {
    if (!approve && !reason.trim()) return setProblem(M.needReason);
    setBusy(true);
    const r = await actions.decide(id, approve, reason);
    setBusy(false);
    if (r.error) return setProblem(r.error);
    setProblem(undefined);
    setDeclining(null);
    setReason("");
    setNote(r.gone ? M.gone : approve ? M.approved : M.declined);
    setItems((all) => all.filter((m) => m.id !== id));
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
      {items.length === 0 ? (
        <p className="text-body-m text-ink-muted">{M.empty}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((m) => (
            <li
              key={m.id}
              data-testid="media-item"
              className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-sm"
            >
              <div>
                <p className="text-label-s text-ink-muted">
                  {m.kind === "poster" ? S.chips.poster : S.chips.trailer}
                </p>
                <h2 className="text-heading-m text-ink">{m.eventName}</h2>
                <p className="text-body-s text-ink-muted">
                  {M.byLine
                    .replace("{organisation}", m.organisation)
                    .replace("{when}", lagosLabel(m.startsAt))}
                </p>
              </div>
              {m.url &&
                (m.kind === "poster" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link from private storage
                  <img
                    src={m.url}
                    alt={`${S.chips.poster}: ${m.eventName}`}
                    className="aspect-[4/5] w-full max-w-[18rem] rounded-[4px] bg-app object-cover"
                  />
                ) : (
                  // eslint-disable-next-line jsx-a11y/media-has-caption -- an organiser's trailer; no captions exist
                  <video
                    src={m.url}
                    controls
                    playsInline
                    preload="metadata"
                    aria-label={`${S.chips.trailer}: ${m.eventName}`}
                    className="w-full max-w-[22rem] rounded-[4px] bg-black"
                  />
                ))}
              {declining === m.id ? (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 text-label-m text-ink">
                    {M.reasonLabel}
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="rounded-md border border-line bg-app px-3 py-2 text-body-m"
                    />
                  </label>
                  {problem && <p className="text-body-s text-[#B3261E]">{problem}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" disabled={busy} onClick={() => void decide(m.id, false)}>
                      {M.confirmDecline}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => (setDeclining(null), setProblem(undefined))}
                    >
                      {M.cancel}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={busy} onClick={() => void decide(m.id, true)}>
                    {M.approve}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => (setDeclining(m.id), setReason(""))}
                  >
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
