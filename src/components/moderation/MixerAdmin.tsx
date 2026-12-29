"use client";

import Link from "next/link";
import { AreaOptions } from "@/components/ui/AreaOptions";
import { useEffect, useId, useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { preparePhoto } from "@/lib/photos/shrink";
import {
  naira,
  type AdminMixer,
  type AttentionPayment,
  type ClassFields,
  type MixerAdminActions,
  type MixerFields,
  type MixerPhoto,
} from "@/lib/mixers/types";

const A = app.moderation.mixers;
const F = A.form;
type Area = { id: number; name: string; cityId?: string };
const HOUR = 3600000;
const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m disabled:opacity-60";

/** Design: Mixers (staff). Amor's own mixers as plain staff cards: sold count, edit, the door, cancel. */
export function MixerAdmin({
  actions,
  areas,
  doorHref = (id: string) => `/moderation/mixers/${id}/door`,
}: {
  actions: MixerAdminActions;
  areas: Area[];
  doorHref?: (id: string) => string;
}) {
  const [mixers, setMixers] = useState<AdminMixer[]>([]);
  const [editing, setEditing] = useState<{ id: string | null; fields: MixerFields } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    void actions.list().then((m) => live && setMixers(m));
    return () => {
      live = false;
    };
  }, [actions, version]);
  const blank = (): MixerFields => ({
    name: "",
    venue: "",
    areaId: 0, // no default: the first neighbourhood (Agege) is easy to miss
    startsAt: "",
    endsAt: "",
    description: "",
    shortDescription: "",
    classes: [newClass()],
  });
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-heading-l text-ink">{A.title}</h1>
          <p className="text-body-m text-ink-muted">{A.lead}</p>
        </div>
        <Button
          type="button"
          variant="gold"
          onClick={() => setEditing({ id: null, fields: blank() })}
        >
          + {A.new}
        </Button>
      </div>
      {mixers.length === 0 ? (
        <p className="text-body-m text-ink-muted">{A.none}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {mixers.map((m) => (
            <MixerRow
              key={m.id}
              m={m}
              doorHref={doorHref(m.id)}
              onEdit={async () => {
                const fields = await actions.load(m.id);
                if (fields) setEditing({ id: m.id, fields });
              }}
              onCancel={async (reason) => {
                const r = await actions.cancel(m.id, reason);
                if (!r.error)
                  setMixers((all) =>
                    all.map((x) => (x.id === m.id ? { ...x, status: "cancelled" } : x)),
                  );
                return r;
              }}
            />
          ))}
        </ul>
      )}
      <Attention actions={actions} />
      <MixerForm
        key={editing ? (editing.id ?? "new") : "none"}
        editing={editing}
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

function MixerRow({
  m,
  doorHref,
  onEdit,
  onCancel,
}: {
  m: AdminMixer;
  doorHref: string;
  onEdit: () => void;
  onCancel: (reason: string) => Promise<{ error?: string }>;
}) {
  const id = useId();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  return (
    <li
      data-testid="admin-mixer"
      className={cn(
        "flex flex-col gap-2 rounded-[4px] bg-surface p-4 shadow-[0_1px_4px_rgba(46,10,20,0.1)]",
        m.status === "cancelled" && "opacity-70",
      )}
    >
      <p className="text-label-l text-ink">{m.name}</p>
      <p className="text-body-s text-ink-muted">
        {m.venue} · {lagosLabel(m.startsAt)}
      </p>
      <p className="text-body-s text-ink">
        {m.status === "cancelled"
          ? A.cancelled
          : A.sold.replace("{sold}", String(m.sold)).replace("{places}", String(m.places))}
      </p>
      {m.status === "live" && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            aria-label={A.edit.replace("{mixer}", m.name)}
            onClick={onEdit}
          >
            ✎
          </Button>
          <Link
            href={doorHref}
            className="inline-flex min-h-11 items-center px-2 text-label-m text-ink-brand underline decoration-dashed underline-offset-4"
          >
            {A.doorLink}
          </Link>
          <Button type="button" variant="ghost" onClick={() => setCancelling(true)}>
            {A.cancel}
          </Button>
        </div>
      )}
      {cancelling && m.status === "live" && (
        <div className="flex flex-col gap-2 rounded-[4px] bg-[#FFD9CC] p-3">
          <p className="text-body-s text-ink">{A.cancelNote}</p>
          <label htmlFor={`${id}-reason`} className="text-label-m text-ink">
            {A.cancelReason}
          </label>
          <input
            id={`${id}-reason`}
            className={input}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <FormError message={error} />
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            disabled={!reason.trim()}
            onClick={() =>
              void onCancel(reason).then((r) =>
                r.error ? setError(r.error) : setCancelling(false),
              )
            }
          >
            {A.cancelConfirm}
          </Button>
        </div>
      )}
    </li>
  );
}

const newClass = (): ClassFields => ({
  name: "",
  priceKobo: 0,
  places: null,
  placesMen: null,
  placesWomen: null,
  perks: [],
  vipSee: false,
  vipSit: false,
});

/** "2026-12-19T17:00:00Z" ↔ "2026-12-19T18:00" (Lagos is UTC+1 all year). */
const toLocal = (iso: string) =>
  iso ? new Date(Date.parse(iso) + HOUR).toISOString().slice(0, 16) : "";
const fromLocal = (v: string) => new Date(`${v}:00+01:00`).toISOString();

function MixerForm({
  editing,
  areas,
  actions,
  onClose,
}: {
  editing: { id: string | null; fields: MixerFields } | null;
  areas: Area[];
  actions: MixerAdminActions;
  onClose: () => void;
}) {
  const id = useId();
  const f0 = editing?.fields;
  const [f, setF] = useState<MixerFields | undefined>(f0);
  const [starts, setStarts] = useState(f0 ? toLocal(f0.startsAt) : "");
  const [hours, setHours] = useState(
    f0 && f0.startsAt && f0.endsAt
      ? Math.round((Date.parse(f0.endsAt) - Date.parse(f0.startsAt)) / HOUR)
      : 5,
  );
  const [savedId, setSavedId] = useState<string | null>(editing?.id ?? null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  if (!f) return null;
  const sold = f.classes.some((c) => (c.sold ?? 0) > 0);
  const set = (patch: Partial<MixerFields>) => {
    setSaved(false);
    setF({ ...f, ...patch });
  };
  const setClass = (i: number, patch: Partial<ClassFields>) =>
    set({ classes: f.classes.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const num = (v: string) => (v === "" ? null : Math.max(0, Math.floor(Number(v))));
  return (
    <Sheet open={!!editing} onClose={onClose} label={F.title}>
      <form
        className="flex flex-col gap-3 px-5 pt-12 pb-5"
        onSubmit={(e) => {
          e.preventDefault();
          setError(undefined);
          if (!f.areaId) return setError(F.needArea);
          if (!starts) return setError(A.invalid);
          const s = fromLocal(starts);
          void actions
            .save(savedId, {
              ...f,
              startsAt: s,
              endsAt: new Date(Date.parse(s) + hours * HOUR).toISOString(),
            })
            .then((r) => {
              if (r.error) setError(r.error);
              else {
                setSaved(true);
                setSavedId(r.id ?? savedId);
              }
            });
        }}
      >
        <h2 className="text-heading-m text-ink">{F.title}</h2>
        {sold && (
          <p className="rounded-[3px] bg-[#FFE7B8] p-3 text-body-s text-ink">{A.changedNote}</p>
        )}
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {F.name}
          <input className={input} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {F.venue}
            <input
              className={input}
              value={f.venue}
              onChange={(e) => set({ venue: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {F.area}
            <select
              className={input}
              value={f.areaId || ""}
              onChange={(e) => set({ areaId: Number(e.target.value) })}
            >
              <option value="" disabled>
                {F.chooseArea}
              </option>
              <AreaOptions areas={areas} />
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {F.starts}
            <input
              type="datetime-local"
              className={input}
              value={starts}
              onChange={(e) => {
                setSaved(false);
                setStarts(e.target.value);
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-label-m text-ink">
            {F.hours}
            <select
              className={input}
              value={hours}
              onChange={(e) => {
                setSaved(false);
                setHours(Number(e.target.value));
              }}
            >
              {[2, 3, 4, 5, 6, 8, 10, 12].map((h) => (
                <option key={h} value={h}>
                  {F.hoursN.replace("{n}", String(h))}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {F.short}
          <input
            className={input}
            maxLength={120}
            value={f.shortDescription}
            onChange={(e) => set({ shortDescription: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-label-m text-ink">
          {F.long}
          <textarea
            className={cn(input, "min-h-32 py-2")}
            maxLength={2000}
            value={f.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </label>
        <Pictures mixerId={savedId} mixerName={f.name} initial={f.photos ?? []} actions={actions} />
        <fieldset className="flex flex-col gap-3">
          <legend className="text-label-l text-ink">{F.classes}</legend>
          <p className="text-body-s text-ink-muted">{F.feeNote}</p>
          {f.classes.map((c, i) => {
            const locked = (c.sold ?? 0) > 0;
            const split = c.places === null && (c.placesMen !== null || c.placesWomen !== null);
            return (
              <div
                key={c.id ?? `new-${i}`}
                data-testid="class-form"
                className="flex flex-col gap-2 rounded-[4px] bg-surface p-3"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-label-m text-ink">
                    {F.className}
                    <input
                      className={input}
                      value={c.name}
                      onChange={(e) => setClass(i, { name: e.target.value })}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-label-m text-ink">
                    {F.price}
                    <input
                      className={input}
                      inputMode="numeric"
                      disabled={locked}
                      value={c.priceKobo ? String(c.priceKobo / 100) : ""}
                      onChange={(e) =>
                        setClass(i, {
                          priceKobo:
                            Math.round(Number(e.target.value.replace(/[^0-9.]/g, "")) * 100) || 0,
                        })
                      }
                    />
                  </label>
                </div>
                {locked && <p className="text-body-s text-ink-muted">{F.priceLocked}</p>}
                <label className="flex items-center gap-2 text-label-m text-ink">
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={split}
                    onChange={(e) =>
                      setClass(
                        i,
                        e.target.checked
                          ? { places: null, placesMen: c.places ?? 0, placesWomen: 0 }
                          : {
                              places: (c.placesMen ?? 0) + (c.placesWomen ?? 0),
                              placesMen: null,
                              placesWomen: null,
                            },
                      )
                    }
                  />
                  {F.split}
                </label>
                {split ? (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-label-m text-ink">
                      {F.men}
                      <input
                        className={input}
                        inputMode="numeric"
                        value={c.placesMen ?? ""}
                        onChange={(e) => setClass(i, { placesMen: num(e.target.value) })}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-label-m text-ink">
                      {F.women}
                      <input
                        className={input}
                        inputMode="numeric"
                        value={c.placesWomen ?? ""}
                        onChange={(e) => setClass(i, { placesWomen: num(e.target.value) })}
                      />
                    </label>
                  </div>
                ) : (
                  <label className="flex flex-col gap-1 text-label-m text-ink">
                    {F.places}
                    <input
                      className={input}
                      inputMode="numeric"
                      value={c.places ?? ""}
                      onChange={(e) => setClass(i, { places: num(e.target.value) })}
                    />
                  </label>
                )}
                <label className="flex flex-col gap-1 text-label-m text-ink">
                  {F.perks}
                  <textarea
                    className={cn(input, "min-h-20 py-2")}
                    value={c.perks.join("\n")}
                    onChange={(e) => setClass(i, { perks: e.target.value.split("\n").slice(0, 8) })}
                  />
                </label>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-label-m text-ink">
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={c.vipSee}
                      onChange={(e) => setClass(i, { vipSee: e.target.checked })}
                    />
                    {F.vipSee}
                  </label>
                  <label className="flex items-center gap-2 text-label-m text-ink">
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={c.vipSit}
                      onChange={(e) => setClass(i, { vipSit: e.target.checked })}
                    />
                    {F.vipSit}
                  </label>
                </div>
                {f.classes.length > 1 && !locked && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="self-start"
                    onClick={() => set({ classes: f.classes.filter((_, j) => j !== i) })}
                  >
                    {F.removeClass}
                  </Button>
                )}
              </div>
            );
          })}
          {f.classes.length < 5 && (
            <Button
              type="button"
              variant="secondary"
              className="self-start"
              onClick={() => set({ classes: [...f.classes, newClass()] })}
            >
              + {F.addClass}
            </Button>
          )}
        </fieldset>
        <FormError message={error} />
        {saved && (
          <p id={`${id}-saved`} role="status" className="text-body-s text-ink-brand">
            {F.saved}
          </p>
        )}
        <Button type="submit" className="self-end">
          {F.save}
        </Button>
      </form>
    </Sheet>
  );
}

/** Money that needs a person: an amount that didn't match, a failed refund, or one not done after a day. */
function Attention({ actions }: { actions: MixerAdminActions }) {
  const T = A.attention;
  const [rows, setRows] = useState<AttentionPayment[]>([]);
  const [retried, setRetried] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    void actions.attention().then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [actions]);
  return (
    <section aria-labelledby="attention" className="flex flex-col gap-2">
      <h2 id="attention" className="text-heading-m text-ink">
        {T.title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-body-m text-ink-muted">{T.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((p) => (
            <li
              key={p.reference}
              data-testid="attention"
              className="flex flex-wrap items-center gap-3 rounded-[4px] bg-[#FFD9CC] p-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-label-l text-ink">
                  {T.status[p.status]} · {naira(p.amountKobo)}
                </p>
                <p className="text-body-s break-all text-ink">
                  {p.firstName ?? "—"} · {p.mixerName} · {p.className} · {p.reference}
                </p>
              </div>
              {p.status === "refund_failed" &&
                (retried.includes(p.reference) ? (
                  <p role="status" className="text-body-s text-ink">
                    {T.retried}
                  </p>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      void actions
                        .retryRefund(p.reference)
                        .then((r) => !r.error && setRetried((x) => [...x, p.reference]))
                    }
                  >
                    {T.retry}
                  </Button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The mixer's pictures (saved straight away, apart from "Save mixer"): add, move earlier, remove. */
function Pictures({
  mixerId,
  mixerName,
  initial,
  actions,
}: {
  mixerId: string | null;
  mixerName: string;
  initial: MixerPhoto[];
  actions: MixerAdminActions;
}) {
  const [photos, setPhotos] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (step: () => Promise<{ photos?: MixerPhoto[]; error?: string }>) => {
    setBusy(true);
    setError(undefined);
    try {
      const r = await step();
      if (r.error) setError(r.error);
      else if (r.photos) setPhotos(r.photos);
    } catch {
      // The request itself failed (a file too big for the server, or the connection dropped).
      setError(A.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-label-l text-ink">{F.pictures}</legend>
      <p className="rounded-[3px] bg-[#FFE7B8] p-3 text-body-s text-ink">{F.picturesNote}</p>
      {!mixerId ? (
        <p className="text-body-s text-ink-muted">{F.saveFirst}</p>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p, i) => (
              <li
                key={p.id}
                data-testid="admin-photo"
                className="flex flex-col gap-1 rounded-[3px] bg-white p-1.5 shadow"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.url}
                  alt={app.mixers.picture
                    .replace("{n}", String(i + 1))
                    .replace("{mixer}", mixerName)}
                  className="aspect-[4/3] w-full rounded-[2px] object-cover"
                />
                <div className="flex flex-wrap gap-1">
                  {i > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        const ids = photos.map((x) => x.id);
                        [ids[i - 1], ids[i]] = [ids[i]!, ids[i - 1]!];
                        void run(() => actions.orderPhotos(mixerId, ids));
                      }}
                    >
                      {F.moveEarlier}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void run(() => actions.removePhoto(mixerId, p.id))}
                  >
                    {F.removePicture}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {photos.length < 6 ? (
            <label className="flex flex-col gap-1 text-label-m text-ink">
              {busy ? F.uploading : F.addPicture}
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                className="text-body-s"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  void run(async () => {
                    // Shrunk on the phone first, like profile photos, so big camera files fit.
                    const prepared = await preparePhoto(file);
                    const form = new FormData();
                    form.set("photo", prepared.blob, file.name);
                    return actions.addPhoto(mixerId, form);
                  });
                }}
              />
            </label>
          ) : (
            <p className="text-body-s text-ink-muted">{F.full}</p>
          )}
          <FormError message={error} />
        </>
      )}
    </fieldset>
  );
}
