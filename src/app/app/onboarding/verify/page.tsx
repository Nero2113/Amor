import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { SubmitButton } from "@/components/onboarding/SubmitButton";
import app from "@/content/app.json";
import { continueFrom } from "@/lib/onboarding/actions";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const V = app.onboarding.steps.verify;
export const metadata: Metadata = { title: V.title };

async function Body() {
  const { position } = await loadOnboarding();
  guard(position, "verify");
  return (
    <form action={continueFrom.bind(null, "verify")} className="flex flex-1 flex-col gap-5">
      <div className="relative mb-10 grid -rotate-[1.2deg] animate-drop-in grid-cols-[1fr_5.5rem] gap-3 rounded-sm bg-surface px-4 pt-5 pb-4 shadow-[0_4px_12px_rgba(46,10,20,0.14)]">
        <p className="border-r-[1.5px] border-line-subtle pr-3 text-body-s text-ink-muted">
          {V.body}
        </p>
        <div
          aria-hidden="true"
          className="grid h-24 rotate-6 place-items-center rounded-sm border-[3px] border-dashed border-accent bg-[#FFF4EF] p-1.5 text-center text-[0.66rem] font-extrabold text-accent"
        >
          <div>
            <svg
              viewBox="0 0 24 24"
              className="mx-auto size-9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="12" cy="9" r="4" />
              <path d="M5 21c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5" />
            </svg>
            {V.stamp}
          </div>
        </div>
        <span
          aria-hidden="true"
          className="absolute right-4 -bottom-11 grid h-[4.6rem] w-[9.4rem] -rotate-12 animate-thump place-items-center rounded-[50%] border-[3px] border-brand/55 bg-app/60 text-center text-[0.62rem] font-extrabold tracking-widest text-brand/70 [animation-delay:600ms]"
        >
          {V.postmark}
        </span>
      </div>
      <div className="flex-1" />
      <SubmitButton>{V.cta}</SubmitButton>
    </form>
  );
}
export default function Page() {
  return (
    <StepFrame step="verify" title={V.title}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
