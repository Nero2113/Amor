"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/Button";
import { useKeptForm } from "@/components/ui/useKeptForm";
import app from "@/content/app.json";
import type { Taste } from "@/lib/tastes/data";
import { offeredFor } from "@/lib/tastes/pick";
import { saveTraits, type TraitsState } from "@/lib/traits/actions";
import { feet, LIMITS, rangeText, TRAITS, type AboutMe, type MyType } from "@/lib/traits/lists";

const T = app.traits;
const label = (k: string) => T.labels[k as keyof typeof T.labels] ?? k;
const chip = (on: boolean) =>
  cn(
    "inline-flex min-h-11 items-center rounded-full border-2 px-3.5 text-label-m transition-transform focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40",
    on
      ? "-rotate-1 border-transparent bg-[#FFD9CC] text-ink shadow-[0_2px_6px_rgba(46,10,20,0.18)]"
      : "border-line bg-surface text-ink",
  );

/** One choice (About me height / build / style). */
function Pick({
  name,
  title,
  keys,
  value,
  onChange,
}: {
  name: string;
  title: string;
  keys: readonly string[];
  value?: string;
  onChange: (v?: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-label-m text-ink">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={value === k}
            onClick={() => onChange(value === k ? undefined : k)}
            className={chip(value === k)}
          >
            {label(k)}
          </button>
        ))}
      </div>
      {value && <input type="hidden" name={name} value={value} />}
    </fieldset>
  );
}

const slider =
  "h-11 w-full cursor-pointer accent-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** About me height: an exact height, 4'6" to 7'0", or nothing. */
function Height({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  const { min, max } = LIMITS.height;
  return (
    <div role="group" aria-labelledby="height-label" className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span id="height-label" className="text-label-m text-ink">
          {T.height}
        </span>
        {value !== undefined && (
          <b aria-hidden className="text-heading-s text-ink-brand">
            {feet(value)}
          </b>
        )}
      </div>
      {value === undefined ? (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          onClick={() => onChange(67)}
        >
          {T.addHeight}
        </Button>
      ) : (
        <div className="flex items-center gap-3">
          <input
            type="range"
            name="heightIn"
            aria-label={T.height}
            aria-valuetext={feet(value)}
            min={min}
            max={max}
            step={1}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className={slider}
          />
          <Button type="button" variant="ghost" onClick={() => onChange(undefined)}>
            {T.removeHeight}
          </Button>
        </div>
      )}
    </div>
  );
}

/** A My Type range: two sliders; the far ends mean "any" (left open). */
function Range({
  kind,
  title,
  from,
  to,
  onChange,
}: {
  kind: "age" | "height";
  title: string;
  from?: number;
  to?: number;
  onChange: (from?: number, to?: number) => void;
}) {
  const { min, max } = LIMITS[kind];
  const show = (n: number) => (kind === "age" ? String(n) : feet(n));
  const [fromLabel, toLabel, fromName, toName] =
    kind === "age"
      ? [T.ageFrom, T.ageTo, "ageMin", "ageMax"]
      : [T.heightFrom, T.heightTo, "heightMin", "heightMax"];
  const lo = from ?? min;
  const hi = to ?? max;
  const open = (n: number, edge: number) => (n === edge ? undefined : n);
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 flex w-full items-center justify-between gap-2 text-label-m text-ink">
        {title}
        <b className="text-label-m text-ink-brand">{rangeText(kind, from, to)}</b>
      </legend>
      {(
        [
          [fromLabel, lo, (n: number) => onChange(open(n, min), open(Math.max(n, hi), max))],
          [toLabel, hi, (n: number) => onChange(open(Math.min(n, lo), min), open(n, max))],
        ] as const
      ).map(([label, v, set]) => (
        <label
          key={label}
          className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-label-s text-ink-muted"
        >
          {label}
          <input
            type="range"
            aria-label={label}
            aria-valuetext={v === (label === fromLabel ? min : max) ? T.any : show(v)}
            min={min}
            max={max}
            step={1}
            value={v}
            onChange={(e) => set(Number(e.target.value))}
            className={slider}
          />
        </label>
      ))}
      {from !== undefined && <input type="hidden" name={fromName} value={from} />}
      {to !== undefined && <input type="hidden" name={toName} value={to} />}
    </fieldset>
  );
}

/** Several choices (personality, My Type rows). */
function Many({
  name,
  title,
  hint,
  items,
  value,
  max,
  onChange,
}: {
  name: string;
  title: string;
  hint?: string;
  items: { key: string; text: string }[];
  value: string[];
  max?: number;
  onChange: (v: string[]) => void;
}) {
  const full = max !== undefined && value.length >= max;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-label-m text-ink">
        {title} {hint && <span className="text-label-s text-ink-muted">· {hint}</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {items.map(({ key, text }) => {
          const on = value.includes(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => onChange(on ? value.filter((x) => x !== key) : [...value, key])}
              className={chip(on)}
            >
              {text}
            </button>
          );
        })}
      </div>
      {value.map((v) => (
        <input key={v} type="hidden" name={name} value={v} />
      ))}
    </fieldset>
  );
}

/** Design: About me & My Type (index cards). Everything optional. */
export function TraitsForm({
  initial,
  tastes,
  save = saveTraits,
  done,
}: {
  initial: { about: AboutMe; type: MyType };
  tastes: Taste[];
  save?: (p: TraitsState, f: FormData) => Promise<TraitsState>;
  /** Where to go once saved (back to the profile, or to Discover if that's where they came from). */
  done: string;
}) {
  const [state, onSubmit, pending] = useKeptForm(save, {} as TraitsState);
  const router = useRouter();
  useEffect(() => {
    if (state.saved) router.push(done);
  }, [state, done, router]);
  const [about, setAbout] = useState(initial.about);
  const [type, setType] = useState(initial.type);
  const keys = (k: readonly string[]) => k.map((key) => ({ key, text: label(key) }));
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <section
        aria-labelledby="about-me"
        className="flex flex-col gap-4 -rotate-[0.4deg] rounded-[4px] bg-surface p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
      >
        <h2 id="about-me" className="text-heading-s text-ink">
          {T.aboutMe}
        </h2>
        <p className="text-body-s text-ink-muted">{T.aboutMeHint}</p>
        <Height value={about.heightIn} onChange={(v) => setAbout((a) => ({ ...a, heightIn: v }))} />
        <Pick
          name="build"
          title={T.build}
          keys={TRAITS.build}
          value={about.build}
          onChange={(v) => setAbout((a) => ({ ...a, build: v }))}
        />
        <Pick
          name="style"
          title={T.style}
          keys={TRAITS.style}
          value={about.style}
          onChange={(v) => setAbout((a) => ({ ...a, style: v }))}
        />
        <Many
          name="personality"
          title={T.personality}
          hint={T.personalityMax}
          items={keys(TRAITS.personality)}
          value={about.personality}
          max={3}
          onChange={(v) => setAbout((a) => ({ ...a, personality: v }))}
        />
      </section>
      <section
        aria-labelledby="my-type"
        className="flex flex-col gap-4 rotate-[0.4deg] rounded-[4px] bg-[#FFE7B8] p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
      >
        <h2 id="my-type" className="text-heading-s text-ink">
          {T.myType}
        </h2>
        <p className="text-body-s text-ink-muted">{T.myTypeHint}</p>
        <Range
          kind="age"
          title={T.age}
          from={type.ageMin}
          to={type.ageMax}
          onChange={(ageMin, ageMax) => setType((t) => ({ ...t, ageMin, ageMax }))}
        />
        <Range
          kind="height"
          title={T.height}
          from={type.heightMin}
          to={type.heightMax}
          onChange={(heightMin, heightMax) => setType((t) => ({ ...t, heightMin, heightMax }))}
        />
        <Many
          name="builds"
          title={T.build}
          items={keys(TRAITS.build)}
          value={type.builds}
          onChange={(v) => setType((t) => ({ ...t, builds: v }))}
        />
        <Many
          name="styles"
          title={T.style}
          items={keys(TRAITS.style)}
          value={type.styles}
          onChange={(v) => setType((t) => ({ ...t, styles: v }))}
        />
        <Many
          name="personalities"
          title={T.personality}
          items={keys(TRAITS.personality)}
          value={type.personalities}
          onChange={(v) => setType((t) => ({ ...t, personalities: v }))}
        />
        <Many
          name="loves"
          title={T.loves}
          items={offeredFor(tastes, "love", initial.type.loves).map((t) => ({
            key: t.id,
            text: `${t.emoji} ${t.label}`,
          }))}
          value={type.loves}
          onChange={(v) => setType((t) => ({ ...t, loves: v }))}
        />
      </section>
      {state.error && (
        <p role="alert" className="text-body-s text-danger">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p role="status" className="text-body-m text-ink">
          {T.saved}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {T.save}
      </Button>
    </form>
  );
}
