"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { useKeptForm } from "@/components/ui/useKeptForm";
import app from "@/content/app.json";
import { saveValues, type ValuesState } from "@/lib/values/actions";
import type { MyValues, ValuesQuestion } from "@/lib/values/types";
import { FormError, SubmitButton } from "./SubmitButton";

const V = app.onboarding.steps.values;
const TILTS = ["-rotate-[0.8deg] bg-[#FFE7B8]", "rotate-[0.6deg] bg-[#FFD9CC]"];

/** Five values questions as index cards: one answer each, and "This is a dealbreaker for me". */
export function ValuesForm({
  questions,
  initial,
  next,
  preview,
}: {
  questions: ValuesQuestion[];
  initial: MyValues;
  next: "onboarding" | "profile";
  /** Design previews: answering works, saving doesn't. */
  preview?: boolean;
}) {
  const [state, onSubmit] = useKeptForm(
    preview ? async () => ({}) as ValuesState : saveValues,
    {} as ValuesState,
  );
  const [answers, setAnswers] = useState<MyValues>(initial);
  const done = questions.filter((q) => answers[q.id]?.answer).length;
  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      {questions.map((q, i) => {
        const a = answers[q.id];
        return (
          <fieldset
            key={q.id}
            className={cn(
              "flex flex-col gap-3 rounded-[4px] px-4 py-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]",
              TILTS[i % 2],
            )}
          >
            <legend className="sr-only">{q.text}</legend>
            <p aria-hidden="true" className="text-heading-s text-ink">
              {q.text}
            </p>
            <div className="flex flex-col gap-2">
              {q.options.map((o) => (
                <label
                  key={o.key}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line bg-surface px-3 has-checked:border-2 has-checked:border-focus"
                >
                  <input
                    type="radio"
                    name={`q${q.id}`}
                    value={o.key}
                    checked={a?.answer === o.key}
                    onChange={() =>
                      setAnswers((s) => ({
                        ...s,
                        [q.id]: { answer: o.key, dealbreaker: s[q.id]?.dealbreaker ?? false },
                      }))
                    }
                    className="size-5 accent-[#6B1D2F]"
                  />
                  <span className="text-body-m text-ink">{o.label}</span>
                </label>
              ))}
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                role="switch"
                aria-describedby={`deal-hint-${q.id}`}
                name={`deal${q.id}`}
                checked={!!a?.dealbreaker}
                disabled={!a?.answer}
                onChange={(e) =>
                  setAnswers((s) => ({
                    ...s,
                    [q.id]: { answer: s[q.id]?.answer ?? "", dealbreaker: e.target.checked },
                  }))
                }
                className="size-5 accent-[#6B1D2F]"
              />
              <span className="text-label-m text-ink">{V.dealbreaker}</span>
            </label>
            <p id={`deal-hint-${q.id}`} className="-mt-2 pl-8 text-label-s text-ink-muted">
              {V.dealbreakerHint}
            </p>
          </fieldset>
        );
      })}
      <p aria-live="polite" className="text-label-s text-ink-muted">
        {V.answered.replace("{n}", String(done))}
      </p>
      <FormError message={state.error} />
      <div className="mt-auto">
        <SubmitButton disabled={done < questions.length}>
          {next === "onboarding" ? app.onboarding.next : V.save}
        </SubmitButton>
      </div>
    </form>
  );
}
