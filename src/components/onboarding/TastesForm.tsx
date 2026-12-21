"use client";

import { useActionState, useState } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { saveTastes } from "@/lib/tastes/actions";
import type { Taste } from "@/lib/tastes/data";
import { MAX_PICKS, MIN_LOVES, offeredFor, togglePick, type Picks } from "@/lib/tastes/pick";
import { FormError, SubmitButton } from "./SubmitButton";

const T = app.onboarding.steps.tastes;
const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2", "rotate-[-1.5deg]"];

function Stickers({
  kind,
  tastes,
  picks,
  onToggle,
}: {
  kind: "love" | "hate";
  tastes: Taste[];
  picks: Picks;
  onToggle: (id: string) => void;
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
        {tastes.map((t, i) => {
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
  const ready = picks.loves.length >= MIN_LOVES;
  return (
    <form
      action={action}
      onSubmit={preview ? (e) => e.preventDefault() : undefined}
      className="flex flex-1 flex-col gap-6"
    >
      <input type="hidden" name="next" value={next} />
      <Stickers
        kind="love"
        tastes={offeredFor(tastes, "love", initial.loves)}
        picks={picks}
        onToggle={(id) => setPicks((p) => togglePick(p, "love", id))}
      />
      <Stickers
        kind="hate"
        tastes={offeredFor(tastes, "hate", initial.hates)}
        picks={picks}
        onToggle={(id) => setPicks((p) => togglePick(p, "hate", id))}
      />
      <FormError message={state.error} />
      <div className="mt-auto">
        <SubmitButton disabled={!ready}>
          {next === "onboarding" ? app.onboarding.next : T.save}
        </SubmitButton>
      </div>
    </form>
  );
}
