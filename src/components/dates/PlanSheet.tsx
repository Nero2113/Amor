"use client";

import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { DateActions, DatePlan, DateTime, Spot } from "@/lib/dates/types";
import { SpotList } from "./SpotList";
import { SpotMap, type MapArea } from "./SpotMap";
import { TimesPicker } from "./TimesPicker";

const D = app.dates;
type Tab = "spots" | "map" | "times";

/** Plan a date: choose a spot (suggested, or search), offer up to 3 times, send. */
export function PlanSheet({
  open,
  onClose,
  matchId,
  name,
  now,
  actions,
  daytimeFirst,
  areas = [],
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  matchId: string;
  name: string;
  now: string;
  actions: DateActions;
  daytimeFirst?: boolean;
  /** Both people's neighbourhoods (already shown on their cards), shaded on the map. */
  areas?: MapArea[];
  onSent: (plan: DatePlan | null) => void;
}) {
  const [tab, setTab] = useState<Tab>("spots");
  const [query, setQuery] = useState("");
  const [spots, setSpots] = useState<Spot[]>([]);
  const [more, setMore] = useState(true);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [times, setTimes] = useState<DateTime[]>([]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const asked = useRef(0);

  useEffect(() => {
    if (!open) return;
    const ask = ++asked.current;
    const t = setTimeout(
      () =>
        void actions
          .suggest(matchId, query)
          .then((list) => {
            if (ask !== asked.current) return;
            setSpots(list);
            setMore(list.length >= 10);
          })
          .catch(() => {}),
      query ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [open, query, matchId, actions]);

  // Picking a spot moves on to the times (step by step).
  const choose = (s: Spot) => {
    setSpot(s);
    setError(undefined);
    setTab("times");
  };
  const send = async () => {
    if (!spot) return setError(D.needSpot);
    if (!times.length) {
      setTab("times");
      return setError(D.needTime);
    }
    setBusy(true);
    setError(undefined);
    try {
      const r = await actions.propose(matchId, spot.id, times);
      if (r.error) setError(r.error);
      else {
        onSent(r.plan ?? null);
        setSpot(null);
        setTimes([]);
        setTab("spots");
      }
    } catch {
      setError(D.sendFailed);
    }
    setBusy(false);
  };
  const tabs: { id: Tab; label: string }[] = [
    { id: "spots", label: D.tabs.spots },
    { id: "map", label: D.tabs.map },
    { id: "times", label: D.tabs.times },
  ];

  return (
    <Sheet wide open={open} onClose={onClose} label={D.sheetTitle.replace("{name}", name)}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="px-4 pt-4 pr-16 sm:px-8">
          <h2 className="text-heading-m text-ink">{D.sheetTitle.replace("{name}", name)}</h2>
          <div
            role="tablist"
            aria-label={D.sheetTitle.replace("{name}", name)}
            className="mt-3 flex gap-2"
          >
            {tabs.map((t, i) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`plan-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`plan-panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={cn(
                  "min-h-11 rounded-full px-4 text-label-m focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  tab === t.id ? "bg-ink-brand text-app" : "bg-surface text-ink",
                )}
              >
                <span
                  className={cn(
                    "mr-1.5 inline-grid size-5 place-items-center rounded-full text-label-s",
                    tab === t.id ? "bg-app text-ink-brand" : "bg-ink-brand text-app",
                  )}
                >
                  {i + 1}
                </span>
                {t.label}
                {t.id === "times" && times.length > 0 && ` (${times.length})`}
              </button>
            ))}
          </div>
        </div>
        <div
          role="tabpanel"
          id={`plan-panel-${tab}`}
          aria-labelledby={`plan-tab-${tab}`}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-8"
        >
          {tab === "spots" && (
            <div className="flex flex-col gap-3">
              <p className="text-body-s text-ink-muted">{D.spotsHint}</p>
              <label className="flex flex-col gap-1 text-label-m text-ink">
                {D.searchLabel}
                <input
                  type="search"
                  value={query}
                  placeholder={D.searchPlaceholder}
                  onChange={(e) => setQuery(e.target.value)}
                  className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
                />
              </label>
              <SpotList
                spots={spots}
                name={name}
                chosen={spot?.id ?? null}
                onChoose={choose}
                onFlag={actions.flag}
              />
              {more && spots.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  className="self-center"
                  onClick={() =>
                    void actions.suggest(matchId, query, spots.length).then((list) => {
                      setSpots((s) => [...s, ...list.filter((x) => !s.some((y) => y.id === x.id))]);
                      setMore(list.length >= 10);
                    })
                  }
                >
                  {D.more}
                </Button>
              )}
            </div>
          )}
          {tab === "map" && (
            <SpotMap spots={spots} areas={areas} chosen={spot?.id ?? null} onChoose={choose} />
          )}
          {tab === "times" && (
            <TimesPicker
              value={times}
              onChange={setTimes}
              now={now}
              name={name}
              daytimeFirst={daytimeFirst}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-dashed border-line bg-surface/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8">
          <p
            data-testid="plan-summary"
            className="mr-auto flex flex-wrap gap-x-3 text-label-m text-ink"
          >
            <span>📍 {spot ? spot.name : D.summary.noSpot}</span>
            <span>
              🕒{" "}
              {times.length
                ? D.summary.times.replace("{n}", String(times.length))
                : D.summary.noTimes}
            </span>
          </p>
          <FormError message={error} />
          <Button type="button" disabled={busy} onClick={() => void send()}>
            {D.send.replace("{name}", name)}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
