"use client";

import { useActionState } from "react";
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
}: {
  prompts: { id: number; text: string }[];
  initial: { prompt_id: number; answer: string }[];
}) {
  const [state, action] = useActionState(savePrompts, {});
  const pick = (n: number) =>
    state.values?.[`prompt${n}`] ?? String(initial[n - 1]?.prompt_id ?? "");
  const said = (n: number) => state.values?.[`answer${n}`] ?? initial[n - 1]?.answer ?? "";
  return (
    <form
      key={JSON.stringify(state.values ?? {})}
      action={action}
      className="flex flex-1 flex-col gap-4"
    >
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
          <label htmlFor={`prompt${n}`} className="sr-only">
            {P.numbered.replace("{n}", String(n))}
          </label>
          <select
            id={`prompt${n}`}
            name={`prompt${n}`}
            defaultValue={pick(n)}
            className="min-h-11 w-full rounded-sm border-0 bg-transparent text-label-s text-ink-muted focus-visible:outline-3 focus-visible:outline-focus"
          >
            <option value="">{P.choose}</option>
            {prompts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.text}
              </option>
            ))}
          </select>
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
      <SubmitButton>{app.onboarding.next}</SubmitButton>
    </form>
  );
}
