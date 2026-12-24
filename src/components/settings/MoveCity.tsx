"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import {
  CITY_IDS,
  CITY_NAMES,
  type CityId,
  type MoveActions,
  type MyMove,
} from "@/lib/cities/types";
import { Card } from "./SettingsCards";

const M = app.settings.move;

/** Settings: ask support to move city. One open request at a time; the answer shows here (and by push). */
export function MoveCity({
  city,
  area,
  areas,
  initial,
  actions,
  index,
}: {
  city: { id: string; name: string };
  area: string | null;
  /** Areas in every Amor city (the form offers the other cities). */
  areas: { id: number; name: string; cityId: CityId }[];
  initial: MyMove | null;
  actions: MoveActions;
  index: number;
}) {
  const [move, setMove] = useState(initial);
  const [asking, setAsking] = useState(false);
  const others = CITY_IDS.filter((c) => c !== city.id);
  const [to, setTo] = useState<CityId>(others[0]!);
  const [areaId, setAreaId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pending = move?.status === "pending";

  async function send() {
    setError(undefined);
    if (!areaId) return setError(M.needArea);
    setBusy(true);
    const r = await actions.request(to, Number(areaId), note);
    setBusy(false);
    if (r.error) return setError(r.error);
    setMove(r.move ?? null);
    setAsking(false);
  }
  async function cancel() {
    if (!move) return;
    setBusy(true);
    const r = await actions.cancel(move.id);
    setBusy(false);
    if (r.ok) setMove({ ...move, status: "cancelled" });
    else setError(M.alreadyAnswered);
  }

  return (
    <Card id="move-city" title={M.title} index={index}>
      <p className="text-body-m text-ink">
        {area ? M.current.replace("{area}", area).replace("{city}", city.name) : M.lead}
      </p>
      {pending ? (
        <>
          <p role="status" className="rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-label-m text-ink">
            {M.pending.replace("{area}", move.toAreaName).replace("{city}", move.toCityName)}
          </p>
          <Button type="button" variant="ghost" disabled={busy} onClick={cancel}>
            {M.cancel}
          </Button>
          {error && (
            <p role="alert" className="text-body-s text-danger">
              {error}
            </p>
          )}
        </>
      ) : asking ? (
        <div className="flex flex-col gap-3">
          <fieldset>
            <legend className="mb-2 text-label-s text-ink-muted">{M.cityLabel}</legend>
            <div className="flex flex-wrap gap-2">
              {others.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input
                    type="radio"
                    name="moveCity"
                    value={c}
                    checked={to === c}
                    onChange={() => {
                      setTo(c);
                      setAreaId("");
                    }}
                    className="peer sr-only"
                  />
                  <span className="inline-flex min-h-11 items-center rounded-[3px] bg-app px-4 text-label-m text-ink peer-checked:-rotate-2 peer-checked:bg-highlight peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
                    {CITY_NAMES[c]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-label-s text-ink-muted">
            {M.areaLabel}
            <select
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className="min-h-11 rounded-[3px] border-2 border-line-strong bg-surface px-3 text-body-m text-ink"
            >
              <option value="">{M.areaPlaceholder}</option>
              {areas
                .filter((a) => a.cityId === to)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label-s text-ink-muted">
            {M.noteLabel}
            <textarea
              value={note}
              maxLength={200}
              rows={2}
              onChange={(e) => setNote(e.target.value)}
              className="rounded-[3px] border-2 border-line-strong bg-surface px-3 py-2 text-body-m text-ink"
            />
          </label>
          {error && (
            <p role="alert" className="text-body-s text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="primary" disabled={busy} onClick={send}>
              {M.send}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
              {M.cancelForm}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {move?.status === "declined" && (
            <p role="status" className="text-body-s text-ink-muted">
              {M.declined
                .replace("{city}", move.toCityName)
                .replace("{reason}", M.reasons[move.reason ?? "other"])}
            </p>
          )}
          {area && <p className="text-body-s text-ink-muted">{M.lead}</p>}
          <Button type="button" variant="secondary" onClick={() => setAsking(true)}>
            {M.ask}
          </Button>
        </>
      )}
    </Card>
  );
}
