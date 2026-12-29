import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { isSkippable, STEPS, stepNumber, type Step } from "@/lib/onboarding/steps";
import { SkipStep } from "./SkipStep";

const O = app.onboarding;

/**
 * Design: onboarding "build your scrapbook" (approved). Back arrow, progress as 8 strips of
 * tape (gold = done, coral = this step), the title and a short lead.
 */
export function StepFrame({
  step,
  title,
  lead,
  back,
  children,
}: {
  step: Step;
  title: string;
  lead?: string;
  /** Where Back goes (defaults to the previous step). */
  back?: string | null;
  children: ReactNode;
}) {
  const n = stepNumber(step);
  const prev = back === undefined ? (n > 1 ? `/onboarding/${STEPS[n - 2]}` : null) : back;
  return (
    <>
      <div className="mx-auto flex min-h-[calc(100dvh-2.75rem)] w-full max-w-[28rem] flex-col gap-5">
        <div className="flex items-center gap-3">
          {prev ? (
            <Link
              href={prev}
              aria-label={O.back}
              className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-ink hover:bg-surface"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m15 5-7 7 7 7"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          ) : (
            <span className="size-11 shrink-0" aria-hidden="true" />
          )}
          <span data-testid="tape-progress" aria-hidden="true" className="flex flex-1 gap-1.5">
            {STEPS.map((s, i) => (
              <i
                key={s}
                className={cn(
                  "h-2.5 flex-1 -rotate-3 rounded-[2px]",
                  i < n - 1 && "bg-highlight",
                  i === n - 1 && "origin-left animate-tape-in bg-accent",
                  i > n - 1 &&
                    "outline-[1.5px] -outline-offset-[1.5px] outline-line-strong outline-dashed",
                )}
              />
            ))}
          </span>
          <span className="shrink-0 text-label-s text-ink-muted">
            {O.progress.replace("{n}", String(n)).replace("{total}", String(STEPS.length))}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="animate-rise text-heading-l text-ink">{title}</h1>
          {lead && (
            <p className="animate-fade text-body-m text-ink-muted [animation-delay:100ms]">
              {lead}
            </p>
          )}
        </div>
        {children}
        {/* Verify and voice carry on without anything saved already, so only these need it. */}
        {isSkippable(step) && step !== "verify" && step !== "voice" && <SkipStep step={step} />}
      </div>
    </>
  );
}
