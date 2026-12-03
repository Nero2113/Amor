"use client";

import { useEffect, useId, useState } from "react";
import { SpotDoodle } from "@/components/dates/SpotDoodle";
import { Sheet } from "@/components/discover/Sheet";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type {
  AdminSpot,
  SpotFields,
  SpotFlag,
  VenueActions,
  VenueFilter,
} from "@/lib/venues/types";

const V = app.venues;
const KINDS = app.dates.kinds as Record<string, string>;
type Area = { id: number; name: string };

/** Design: Venues (staff). Date spots Amor suggests: search, filter, edit, hide or add; and
 *  members' "Closed or wrong?" flags. Same plain staff look as moderation. */
export function VenueAdmin({ actions, areas }: { actions: VenueActions; areas: Area[] }) {
  const [tab, setTab] = useState<"spots" | "flags">("spots");
  const [filter, setFilter] = useState<VenueFilter>({});
  const [spots, setSpots] = useState<AdminSpot[]>([]);
  const [flags, setFlags] = useState<SpotFlag[]>([]);
  const [editing, setEditing] = useState<AdminSpot | "new" | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    const t = setTimeout(
      () => void actions.list(filter).then((s) => live && setSpots(s)),
      filter.query ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [filter, actions, version]);
  useEffect(() => {
    let live = true;
    void actions.flags().then((f) => live && setFlags(f));
    return () => {
      live = false;
    };
  }, [actions, version]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-heading-l text-ink">{V.title}</h1>
        <p className="text-body-m text-ink-muted">{V.lead}</p>
      </div>
      <div role="tablist" aria-label={V.title} className="flex gap-2">
        {(["spots", "flags"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "min-h-11 rounded-full px-4 text-label-m focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
              tab === t ? "bg-ink-brand text-app" : "bg-surface text-ink",
            )}
          >
            {V.tabs[t]}
            {t === "flags" && flags.length > 0 && ` (${flags.length})`}
          </button>
        ))}
      </div>
      {tab === "spots" ? (
        <div role="tabpanel" aria-label={V.tabs.spots} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-48 flex-1 flex-col gap-1 text-label-m text-ink">
              {V.search}
              <input
                type="search"
                value={filter.query ?? ""}
                onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
                className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
              />
            </label>
            <label className="flex flex-col gap-1 text-label-m text-ink">
              {V.kind}
              <select
                value={filter.kind ?? ""}
                onChange={(e) => setFilter((f) => ({ ...f, kind: e.target.value || undefined }))}
                className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
              >
                <option value="">{V.anyKind}</option>
                {Object.entries(KINDS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-label-m text-ink">
              {V.show}
              <select
                value={filter.active === undefined ? "" : String(filter.active)}
                onChange={(e) =>
                  setFilter((f) => ({
                    ...f,
                    active: e.target.value === "" ? undefined : e.target.value === "true",
                  }))
                }
                className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
              >
                <option value="">{V.all}</option>
                <option value="true">{V.active}</option>
                <option value="false">{V.hidden}</option>
              </select>
            </label>
            <Button type="button" variant="gold" onClick={() => setEditing("new")}>
              + {V.add}
            </Button>
          </div>
          <ul className="flex flex-col gap-2">
            {spots.map((s) => (
              <li
                key={s.id}
                data-testid="venue-row"
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-[4px] bg-surface p-3 shadow-[0_1px_4px_rgba(46,10,20,0.1)]",
                  !s.active && "opacity-70",
                )}
              >
                <SpotDoodle kind={s.kind} className="size-11" />
                <div className="min-w-0 flex-1">
                  <p className="text-label-l text-ink">{s.name}</p>
                  <p className="text-body-s text-ink-muted">
                    {KINDS[s.kind] ?? s.kind} · {s.area} · {V.source[s.source]}
                    {!s.active && ` · ${V.hidden}`}
                    {s.openFlags > 0 && ` · ${V.flagsCount.replace("{n}", String(s.openFlags))}`}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={V.edit.replace("{spot}", s.name)}
                  onClick={() => setEditing(s)}
                >
                  ✎
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div role="tabpanel" aria-label={V.tabs.flags}>
          {flags.length === 0 ? (
            <p className="text-body-m text-ink-muted">{V.flags.none}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {flags.map((f) => (
                <li
                  key={f.id}
                  data-testid="flag"
                  className="flex flex-wrap items-center gap-3 rounded-[4px] bg-[#FFE7B8] p-3 shadow-[0_1px_4px_rgba(46,10,20,0.1)]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-label-l text-ink">{f.spotName}</p>
                    <p className="text-body-s text-ink">{f.note ?? app.dates.flag}</p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void actions
                        .resolve(f.id)
                        .then(() => setFlags((all) => all.filter((x) => x.id !== f.id)))
                    }
                  >
                    {V.flags.resolve}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <SpotForm
        key={editing === "new" ? "new" : (editing?.id ?? "none")}
        spot={editing}
        areas={areas}
        actions={actions}
        onClose={() => {
          setEditing(null);
          setVersion((v) => v + 1);
        }}
      />
    </div>
  );
}

function SpotForm({
  spot,
  areas,
  actions,
  onClose,
}: {
  spot: AdminSpot | "new" | null;
  areas: Area[];
  actions: VenueActions;
  onClose: () => void;
}) {
  const id = useId();
  const existing = spot && spot !== "new" ? spot : null;
  const [fields, setFields] = useState<SpotFields>({
    name: existing?.name ?? "",
    kind: existing?.kind ?? "cafe",
    address: existing?.address ?? "",
    areaId: existing?.areaId ?? areas[0]?.id ?? 0,
    lat: existing?.lat ?? 6.5,
    lng: existing?.lng ?? 3.4,
  });
  // Coordinates are typed as text ("6.", "-3") and read as numbers when saving.
  const [coords, setCoords] = useState({ lat: String(fields.lat), lng: String(fields.lng) });
  const [active, setActive] = useState(existing?.active ?? true);
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(existing?.id ?? null);
  const title = existing ? V.edit.replace("{spot}", existing.name) : V.add;
  const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m";
  const set = (k: keyof SpotFields, v: string | number) => {
    setSaved(false);
    setFields((f) => ({ ...f, [k]: v }));
  };
  return (
    <Sheet open={!!spot} onClose={onClose} label={title}>
      <form
        className="flex flex-col gap-3 px-5 pt-12 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          setError(undefined);
          void actions
            .save(savedId, { ...fields, lat: Number(coords.lat), lng: Number(coords.lng) })
            .then((r) => {
              if (r.error) setError(r.error);
              else {
                setSaved(true);
                setSavedId(r.id ?? savedId);
              }
            });
        }}
      >
        <h2 className="text-heading-m text-ink">{title}</h2>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {V.form.name}
          <input
            className={input}
            value={fields.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {V.form.kind}
            <select
              className={input}
              value={fields.kind}
              onChange={(e) => set("kind", e.target.value)}
            >
              {Object.entries(KINDS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {V.form.area}
            <select
              className={input}
              value={fields.areaId}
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
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {V.form.address}
          <input
            className={input}
            value={fields.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {V.form.lat}
            <input
              className={input}
              inputMode="decimal"
              value={coords.lat}
              onChange={(e) => {
                setSaved(false);
                setCoords((c) => ({ ...c, lat: e.target.value }));
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {V.form.lng}
            <input
              className={input}
              inputMode="decimal"
              value={coords.lng}
              onChange={(e) => {
                setSaved(false);
                setCoords((c) => ({ ...c, lng: e.target.value }));
              }}
            />
          </label>
        </div>
        <FormError message={error} />
        {saved && (
          <p role="status" className="text-body-s text-ink-brand">
            {V.form.saved}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          {savedId && !hiding && (
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                active
                  ? setHiding(true)
                  : void actions
                      .setActive(savedId, true, "")
                      .then((r) => !r.error && setActive(true))
              }
            >
              {active ? V.form.hide : V.form.unhide}
            </Button>
          )}
          <Button type="submit">{V.form.save}</Button>
        </div>
        {hiding && savedId && (
          <div className="flex flex-col gap-2 rounded-[4px] bg-[#FFE7B8] p-3">
            <label htmlFor={`${id}-reason`} className="text-label-m text-ink">
              {V.form.reason}
            </label>
            <input
              id={`${id}-reason`}
              className={input}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button
              type="button"
              variant="secondary"
              className="self-end"
              onClick={() =>
                void actions.setActive(savedId, false, reason).then((r) => {
                  if (r.error) setError(r.error);
                  else {
                    setActive(false);
                    setHiding(false);
                  }
                })
              }
            >
              {V.form.hideConfirm}
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  );
}
