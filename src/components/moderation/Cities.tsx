"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { AdminCity, CitiesActions, TypedCity } from "@/lib/cities/types";

const C = app.moderation.cities;

/** Admins: every Amor city, who's waiting in the closed ones, and "Open city" (with a confirmation). */
export function Cities({
  initial,
  typed,
  actions,
}: {
  initial: AdminCity[];
  typed: TypedCity[];
  actions: CitiesActions;
}) {
  const [cities, setCities] = useState(initial);
  const [asking, setAsking] = useState<AdminCity | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>();
  const dialog = useRef<HTMLDivElement>(null);
  // The confirmation takes focus when it opens, and Escape closes it.
  useEffect(() => {
    if (!asking) return;
    dialog.current?.querySelector<HTMLButtonElement>("button:last-of-type")?.focus();
    const close = (e: KeyboardEvent) => e.key === "Escape" && setAsking(null);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [asking]);

  async function open(c: AdminCity) {
    setBusy(true);
    const r = await actions.open(c.cityId);
    setBusy(false);
    setAsking(null);
    if (!r.ok) return setNote(C.failed);
    setNote(C.opened.replace("{city}", c.cityName));
    setCities((await actions.list()).cities);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-heading-l text-ink">{C.title}</h1>
        <p className="mt-1 max-w-[44rem] text-body-m text-ink-muted">{C.lead}</p>
      </div>
      {note && (
        <p
          role="status"
          className="w-fit rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-label-m text-ink"
        >
          {note}
        </p>
      )}
      <ul className="grid gap-4 md:grid-cols-3">
        {cities.map((c) => (
          <li
            key={c.cityId}
            data-testid={`city-${c.cityId}`}
            className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-sm"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-heading-m text-ink">{c.cityName}</h2>
              <span
                className={
                  c.open
                    ? "rounded-full bg-[#D8F0DF] px-2 text-label-s text-ink"
                    : "rounded-full bg-[#FFE7B8] px-2 text-label-s text-ink"
                }
              >
                {c.open ? C.open : C.closed}
              </span>
            </div>
            {c.open ? (
              c.openedAt && (
                <p className="text-body-s text-ink-muted">
                  {C.openedOn.replace("{date}", lagosLabel(c.openedAt))}
                </p>
              )
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-2">
                  <div>
                    <dt className="text-label-s text-ink-muted">{C.women}</dt>
                    <dd className="text-heading-m text-ink">{c.women}</dd>
                    <dd className="text-body-s text-ink-muted">
                      {C.verified.replace("{n}", String(c.womenVerified))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-label-s text-ink-muted">{C.men}</dt>
                    <dd className="text-heading-m text-ink">{c.men}</dd>
                    <dd className="text-body-s text-ink-muted">
                      {C.verified.replace("{n}", String(c.menVerified))}
                    </dd>
                  </div>
                </dl>
                {c.typedNoArea > 0 && (
                  <p className="text-body-s text-ink-muted">
                    {C.typed.replace("{n}", String(c.typedNoArea)).replace("{city}", c.cityName)}
                  </p>
                )}
                <Button type="button" variant="gold" onClick={() => setAsking(c)}>
                  {C.openButton.replace("{city}", c.cityName)}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <section aria-labelledby="demand" className="flex flex-col gap-2">
        <h2 id="demand" className="text-heading-m text-ink">
          {C.demandTitle}
        </h2>
        {typed.length === 0 ? (
          <p className="text-body-m text-ink-muted">{C.demandEmpty}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {typed.map((t) => (
              <li
                key={t.cityName}
                className="rounded-full bg-surface px-3 py-1 text-label-s text-ink"
              >
                <span className="capitalize">{t.cityName}</span> ·{" "}
                {C.people.replace("{n}", String(t.people))}
              </li>
            ))}
          </ul>
        )}
      </section>
      {asking && (
        <div
          ref={dialog}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="open-title"
          aria-describedby="open-body"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(46,10,20,0.45)] p-4"
        >
          <div className="flex w-full max-w-[26rem] flex-col gap-4 rounded-[4px] bg-surface p-6 shadow-lg">
            <h2 id="open-title" className="text-heading-m text-ink">
              {C.confirmTitle.replace("{city}", asking.cityName)}
            </h2>
            <p id="open-body" className="text-body-m text-ink-muted">
              {C.confirmBody}
            </p>
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="primary" disabled={busy} onClick={() => open(asking)}>
                {C.confirm.replace("{city}", asking.cityName)}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAsking(null)}>
                {C.cancel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
