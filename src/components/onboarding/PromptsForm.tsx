"use client";

import { useActionState, useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { savePrompts } from "@/lib/onboarding/actions";
import { FormError, SubmitButton } from "./SubmitButton";

const P = app.onboarding.steps.prompts;
const NOTES = [
  "-rotate-[1.5deg] bg-[#FFE7B8]",
  "rotate-[1.2deg] bg-[#FFD9CC]",
  "-rotate-[0.6deg] bg-[#FFE7B8]",
];

/** Step 6: three sticky notes, each a prompt and your answer. */
export function PromptsForm({
  prompts,
  initial,
  next = "onboarding",
}: {
  prompts: { id: number; text: string }[];
  /** Where saving goes: the next onboarding step, or back to the profile (Edit profile). */
  next?: "onboarding" | "profile";
  /** A note's saved prompt: a list id, or the member's own question. */
  initial: { prompt_id: number; answer: string; own_question?: string }[];
}) {
  const [state, action] = useActionState(savePrompts, {});
  const pick = (n: number) =>
    state.values?.[`prompt${n}`] ??
    (initial[n - 1]?.own_question ? "own" : String(initial[n - 1]?.prompt_id ?? ""));
  const ownText = (n: number) => state.values?.[`own${n}`] ?? initial[n - 1]?.own_question ?? "";
  const said = (n: number) => state.values?.[`answer${n}`] ?? initial[n - 1]?.answer ?? "";
  const [chosen, setChosen] = useState<string[]>(() => [pick(1), pick(2), pick(3)]);
  const [open, setOpen] = useState<number | null>(null);
  const textOf = (id: string) => prompts.find((p) => String(p.id) === id)?.text;
  const choose = (n: number, id: string) => {
    setChosen((c) => c.map((x, i) => (i === n - 1 ? id : x)));
    setOpen(null);
    const next = id === "own" ? `own${n}` : `answer${n}`;
    requestAnimationFrame(() => document.getElementById(next)?.focus());
  };
  const ownElsewhere = chosen.some((c, k) => c === "own" && k !== (open ?? 1) - 1);
  return (
    <>
      <form
        key={JSON.stringify(state.values ?? {})}
        action={action}
        className="flex flex-1 flex-col gap-4"
      >
        <input type="hidden" name="next" value={next} />
        <section
          aria-labelledby="prompts-why"
          className="-rotate-[0.4deg] rounded-[4px] bg-surface px-4 py-3 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
        >
          <h2 id="prompts-why" className="text-label-m text-ink-brand">
            💡 {P.why.title}
          </h2>
          <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-body-s text-ink">
            {P.why.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            data-testid="sticky-note"
            className={cn(
              "flex animate-stick-on flex-col gap-2 rounded-[3px] px-4 py-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)]",
              NOTES[n - 1],
            )}
            style={{ animationDelay: `${(n - 1) * 150}ms` }}
          >
            <input type="hidden" name={`prompt${n}`} value={chosen[n - 1]} />
            <button
              type="button"
              onClick={() => setOpen(n)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-sm text-left focus-visible:outline-3 focus-visible:outline-focus"
            >
              <span className="sr-only">{P.numbered.replace("{n}", String(n))}: </span>
              {chosen[n - 1] === "own" ? (
                <span className="text-label-m text-ink">{P.writeOwn}</span>
              ) : textOf(chosen[n - 1]!) ? (
                <span className="text-label-m text-ink">{textOf(chosen[n - 1]!)}</span>
              ) : (
                <span className="text-label-m text-ink-brand underline decoration-dashed underline-offset-4">
                  {P.choose}
                </span>
              )}
              <span aria-hidden="true" className="shrink-0 text-label-s text-ink-muted">
                {chosen[n - 1] ? P.change : "＋"}
              </span>
            </button>
            {chosen[n - 1] === "own" && (
              <>
                <label htmlFor={`own${n}`} className="sr-only">
                  {P.ownLabel.replace("{n}", String(n))}
                </label>
                <input
                  id={`own${n}`}
                  name={`own${n}`}
                  defaultValue={ownText(n)}
                  minLength={10}
                  maxLength={80}
                  placeholder={P.ownPlaceholder}
                  className="min-h-11 w-full rounded-sm border-0 border-b-2 border-dashed border-ink/30 bg-transparent text-label-m text-ink placeholder:text-ink-muted/70 focus-visible:outline-3 focus-visible:outline-focus"
                />
              </>
            )}
            <label htmlFor={`answer${n}`} className="sr-only">
              {`${P.answer} ${n}`}
            </label>
            <textarea
              id={`answer${n}`}
              name={`answer${n}`}
              defaultValue={said(n)}
              maxLength={300}
              rows={2}
              placeholder={P.answer}
              className="w-full resize-none rounded-sm border-0 border-b-2 border-dashed border-ink/20 bg-transparent text-label-m text-ink placeholder:text-ink-muted/70 focus-visible:outline-3 focus-visible:outline-focus"
            />
          </div>
        ))}
        <p className="text-body-s text-ink-muted">{P.limit}</p>
        <FormError message={state.errors?.prompts ?? state.error} />
        <div className="flex-1" />
        <SubmitButton>
          {next === "profile" ? app.profile.editor.save : app.onboarding.next}
        </SubmitButton>
      </form>
      <Sheet
        open={open !== null}
        onClose={() => setOpen(null)}
        label={P.pickTitle.replace("{n}", String(open ?? 1))}
      >
        <div className="flex flex-col gap-1 px-4 pt-4 pb-2 pr-14">
          <h2 className="text-heading-s text-ink">
            {P.pickTitle.replace("{n}", String(open ?? 1))}
          </h2>
          <p className="text-body-s text-ink-muted">{P.pickLead}</p>
        </div>
        <div className="px-4 pb-3">
          <button
            type="button"
            disabled={ownElsewhere}
            aria-pressed={chosen[(open ?? 1) - 1] === "own"}
            onClick={() => open && choose(open, "own")}
            className="flex min-h-14 w-full flex-col items-start justify-center rounded-[3px] border-2 border-dashed border-brand bg-surface px-3 py-2 text-left text-label-m text-ink-brand transition-transform hover:-rotate-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:rotate-0"
          >
            <span>{P.writeOwn}</span>
            <span className="text-body-s text-ink-muted">
              {ownElsewhere ? P.ownTaken : P.writeOwnHint}
            </span>
          </button>
        </div>
        <ul className="grid min-h-0 gap-2 overflow-y-auto px-4 pb-4 sm:grid-cols-2">
          {prompts.map((p, i) => {
            const id = String(p.id);
            const usedElsewhere = chosen.some((c, k) => c === id && k !== (open ?? 1) - 1);
            const mine = chosen[(open ?? 1) - 1] === id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  data-prompt={id}
                  disabled={usedElsewhere}
                  aria-pressed={mine}
                  onClick={() => open && choose(open, id)}
                  className={cn(
                    "flex min-h-14 w-full items-center justify-between gap-2 rounded-[3px] px-3 py-2 text-left text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.12)] transition-transform hover:-rotate-1 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:rotate-0",
                    i % 2 ? "bg-[#FFD9CC]" : "bg-[#FFE7B8]",
                    mine && "outline-3 outline-brand",
                  )}
                >
                  {p.text}
                  {usedElsewhere && (
                    <span className="shrink-0 text-label-s text-ink-muted">{P.used}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
