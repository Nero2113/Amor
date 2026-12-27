"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { addOwnTaste, saveTastes } from "@/lib/tastes/actions";
import {
  MAX_LABEL,
  MAX_OWN_PER_LIST,
  labelProblem,
  ownCount,
  searchTastes,
} from "@/lib/tastes/custom";
import type { Taste } from "@/lib/tastes/data";
import { MAX_PICKS, MIN_LOVES, offeredFor, togglePick, type Picks } from "@/lib/tastes/pick";
import { FormError, SubmitButton } from "./SubmitButton";

const T = app.onboarding.steps.tastes;
const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2", "rotate-[-1.5deg]"];

/** "Not here? Add your own": a small form inside the picker (a group, not a nested form). */
function AddOwn({
  kind,
  full,
  preview,
  onAdded,
}: {
  kind: "love" | "hate";
  full: boolean;
  preview?: boolean;
  onAdded: (t: Taste) => void;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();
  const O = T.own;
  if (full) return <p className="text-body-s text-ink-muted">{O.limit}</p>;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start rounded-sm border-b-2 border-dashed border-accent px-1 text-label-m text-ink-brand focus-visible:outline-3 focus-visible:outline-focus"
      >
        {O.open}
      </button>
    );
  const add = () => {
    const problem = labelProblem(label);
    if (problem) return setError(O.problems[problem]);
    setError(null);
    start(async () => {
      const r = preview
        ? {
            taste: {
              id: `c-preview-${label.length}`,
              label: label.trim(),
              emoji: emoji || "✨",
              side: "both" as const,
              official: false,
            },
          }
        : await addOwnTaste(label, emoji);
      if ("problem" in r) return setError(O.problems[r.problem]);
      onAdded(r.taste);
      setLabel("");
      setEmoji("");
      setOpen(false);
    });
  };
  return (
    <fieldset className="flex flex-col gap-2 rounded-md border-2 border-line-subtle bg-surface p-3">
      <legend className="px-1 text-label-m text-ink">
        {kind === "love" ? O.titleLove : O.titleHate}
      </legend>
      <div className="flex gap-2">
        <label className="flex w-20 shrink-0 flex-col gap-1 text-label-s text-ink-muted">
          {O.emoji}
          <input
            value={emoji}
            onChange={(e) => setEmoji(e.target.value)}
            maxLength={8}
            placeholder="✨"
            className="min-h-11 rounded-sm border-2 border-line bg-surface px-2 text-center text-body-m text-ink"
          />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-label-s text-ink-muted">
          {O.label}
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            maxLength={MAX_LABEL}
            aria-describedby={`${id}-hint`}
            className="min-h-11 rounded-sm border-2 border-line bg-surface px-3 text-body-m text-ink"
          />
        </label>
      </div>
      <p id={`${id}-hint`} className="text-body-s text-ink-muted">
        {O.hint}
      </p>
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={add}
          disabled={pending || !label.trim()}
          className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-label-m text-on-brand disabled:opacity-50"
        >
          {O.add}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="min-h-11 text-label-m text-ink-muted underline"
        >
          {O.cancel}
        </button>
      </div>
    </fieldset>
  );
}

function Stickers({
  kind,
  tastes,
  shown,
  picks,
  onToggle,
  onAdded,
  preview,
}: {
  kind: "love" | "hate";
  tastes: Taste[];
  /** The stickers matching the search. */
  shown: Taste[];
  picks: Picks;
  onToggle: (id: string) => void;
  onAdded: (t: Taste) => void;
  preview?: boolean;
}) {
  const mine = kind === "love" ? picks.loves : picks.hates;
  const full = mine.length >= MAX_PICKS;
  const id = `tastes-${kind}`;
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={`${id}-count`}>
      <legend className="flex w-full items-baseline justify-between gap-3">
        <span className="text-heading-s text-ink">{kind === "love" ? T.loves : T.hates}</span>
        <span id={`${id}-count`} className="text-label-s text-ink-muted" aria-live="polite">
          {kind === "love" ? T.lovesHint : T.hatesHint} ·{" "}
          {T.count.replace("{n}", String(mine.length))}
        </span>
      </legend>
      <div className="flex flex-wrap gap-2" data-testid={id}>
        {shown.map((t, i) => {
          const on = mine.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => onToggle(t.id)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 text-label-m transition-[transform,background-color] duration-150",
                "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40",
                on
                  ? cn(
                      "border-transparent shadow-[0_2px_6px_rgba(46,10,20,0.18)]",
                      kind === "love" ? "bg-[#FFD9CC] text-ink" : "bg-[#E8E0F5] text-ink",
                      TILTS[i % TILTS.length],
                    )
                  : "border-line bg-surface text-ink hover:-rotate-1",
              )}
            >
              <span aria-hidden="true">{t.emoji}</span>
              {t.label}
            </button>
          );
        })}
      </div>
      <AddOwn
        kind={kind}
        full={ownCount(mine, tastes) >= MAX_OWN_PER_LIST}
        preview={preview}
        onAdded={onAdded}
      />
      {mine.map((x) => (
        <input key={x} type="hidden" name={kind} value={x} />
      ))}
    </fieldset>
  );
}

/** Loves and can't-stands: tap stickers from one list (3-5 loves, up to 5 can't-stands). */
export function TastesForm({
  tastes,
  initial,
  next,
  preview,
}: {
  tastes: Taste[];
  initial: Picks;
  /** Where saving goes: the next onboarding step, or back to Profile. */
  next: "onboarding" | "profile";
  /** Design previews: picking works, saving doesn't. */
  preview?: boolean;
}) {
  const [state, action] = useActionState(saveTastes, {});
  const [picks, setPicks] = useState<Picks>(initial);
  const [list, setList] = useState<Taste[]>(tastes);
  const [query, setQuery] = useState("");
  const ready = picks.loves.length >= MIN_LOVES;
  const lists = (["love", "hate"] as const).map((kind) => {
    const offered = offeredFor(list, kind, kind === "love" ? initial.loves : initial.hates);
    return { kind, offered, shown: searchTastes(offered, query) };
  });
  const added = (kind: "love" | "hate") => (t: Taste) => {
    setList((l) => (l.some((x) => x.id === t.id) ? l : [...l, t]));
    setPicks((p) =>
      (kind === "love" ? p.loves : p.hates).includes(t.id) ? p : togglePick(p, kind, t.id),
    );
  };
  return (
    <form
      action={action}
      onSubmit={preview ? (e) => e.preventDefault() : undefined}
      className="flex flex-1 flex-col gap-6"
    >
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={T.search}
          placeholder={T.search}
          className="min-h-11 rounded-full border-2 border-line bg-surface px-4 text-body-m text-ink"
        />
        {query.trim() && lists.every((l) => l.shown.length === 0) && (
          <p className="text-body-s text-ink-muted" aria-live="polite">
            {T.own.none}
          </p>
        )}
      </div>
      {lists.map(({ kind, offered, shown }) => (
        <Stickers
          key={kind}
          kind={kind}
          tastes={offered}
          shown={shown}
          picks={picks}
          onToggle={(id) => setPicks((p) => togglePick(p, kind, id))}
          onAdded={added(kind)}
          preview={preview}
        />
      ))}
      <FormError message={state.error} />
      <div className="mt-auto">
        <SubmitButton disabled={!ready}>
          {next === "onboarding" ? app.onboarding.next : T.save}
        </SubmitButton>
      </div>
    </form>
  );
}
