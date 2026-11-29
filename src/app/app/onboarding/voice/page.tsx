import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { SubmitButton } from "@/components/onboarding/SubmitButton";
import app from "@/content/app.json";
import { continueFrom } from "@/lib/onboarding/actions";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const V = app.onboarding.steps.voice;
export const metadata: Metadata = { title: V.title };

function Reel() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-12 text-highlight"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 9.8V5.6M13.9 13.1l3.6 2.1M10.1 13.1l-3.6 2.1" />
    </svg>
  );
}

async function Body() {
  const { position, profile } = await loadOnboarding();
  guard(position, "voice");
  return (
    <form action={continueFrom.bind(null, "voice")} className="flex flex-1 flex-col gap-5">
      <div
        data-testid="cassette"
        className="-rotate-[1.5deg] animate-drop-in rounded-[14px] bg-brand-strong p-3.5 shadow-[0_6px_16px_rgba(46,10,20,0.35)]"
      >
        <div className="flex flex-col gap-2 rounded-md bg-[#FFE7B8] px-2.5 pt-2 pb-2.5">
          <span className="border-b-[1.5px] border-line-strong pb-1 text-label-s text-ink-brand">
            {`${profile?.first_name ?? ""} · ${V.title}`}
          </span>
          <div className="flex items-center justify-around rounded-full bg-[#3D1220] px-4 py-2">
            <Reel />
            <span className="mx-1.5 h-[3px] flex-1 rounded-sm bg-[#6B3A44]" />
            <Reel />
          </div>
        </div>
        <p className="mt-2.5 text-center text-label-m text-on-brand tabular-nums">0:00 / 0:30</p>
      </div>
      <p className="-rotate-1 self-start rounded-[3px] bg-[#FFD9CC] px-3 py-2 text-body-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.1)]">
        {V.soon}
      </p>
      <div className="flex-1" />
      <SubmitButton>{app.onboarding.next}</SubmitButton>
    </form>
  );
}
export default function Page() {
  return (
    <StepFrame step="voice" title={V.title} lead={V.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
