"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/Button";
import { useKeptForm } from "@/components/ui/useKeptForm";
import app from "@/content/app.json";
import type { Taste } from "@/lib/tastes/data";
import { saveTraits, type TraitsState } from "@/lib/traits/actions";
import { TRAITS, type AboutMe, type MyType } from "@/lib/traits/lists";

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
}: {
  initial: { about: AboutMe; type: MyType };
  tastes: Taste[];
  save?: (p: TraitsState, f: FormData) => Promise<TraitsState>;
}) {
  const [state, onSubmit, pending] = useKeptForm(save, {} as TraitsState);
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
        <Pick
          name="height"
          title={T.height}
          keys={TRAITS.height}
          value={about.height}
          onChange={(v) => setAbout((a) => ({ ...a, height: v }))}
        />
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
        <Many
          name="heights"
          title={T.height}
          items={keys(TRAITS.height)}
          value={type.heights}
          onChange={(v) => setType((t) => ({ ...t, heights: v }))}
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
          items={tastes.map((t) => ({ key: t.id, text: `${t.emoji} ${t.label}` }))}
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
