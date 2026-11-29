import type { Metadata } from "next";
import { Suspense } from "react";
import { StepFrame } from "@/components/onboarding/StepFrame";
import { SubmitButton } from "@/components/onboarding/SubmitButton";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { continueFrom } from "@/lib/onboarding/actions";
import { guard, loadOnboarding } from "@/lib/onboarding/data";

const P = app.onboarding.steps.photos;
export const metadata: Metadata = { title: P.title };

async function Body() {
  const { position } = await loadOnboarding();
  guard(position, "photos");
  return (
    <form action={continueFrom.bind(null, "photos")} className="flex flex-1 flex-col gap-5">
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-3.5 pt-1.5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            data-testid="photo-slot"
            className={cn(
              "relative animate-drop-in rounded-[3px] bg-surface p-1.5 pb-4 shadow-[0_3px_10px_rgba(46,10,20,0.16)]",
              i === 0
                ? "col-span-2 row-span-2 -rotate-[2.5deg]"
                : i % 2
                  ? "rotate-2"
                  : "-rotate-[2.5deg]",
            )}
            style={{ animationDelay: `${i * 100}ms` }}
          >
            <div
              className={cn(
                "grid place-items-center rounded-[2px] border-2 border-dashed border-line-subtle text-heading-m text-ink-muted/60",
                i === 0 ? "h-full min-h-48" : "aspect-[4/5]",
              )}
            >
              +
            </div>
            {i === 0 && (
              <span className="absolute top-2 -left-1.5 -rotate-[10deg] rounded-full bg-highlight px-2.5 py-0.5 text-label-s text-on-accent shadow-[0_2px_6px_rgba(46,10,20,0.25)]">
                {P.main}
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="-rotate-1 self-start rounded-[3px] bg-[#FFD9CC] px-3 py-2 text-body-s text-ink shadow-[0_2px_6px_rgba(46,10,20,0.1)]">
        {P.soon}
      </p>
      <div className="flex-1" />
      <SubmitButton>{app.onboarding.next}</SubmitButton>
    </form>
  );
}
export default function Page() {
  return (
    <StepFrame step="photos" title={P.title} lead={P.body}>
      <Suspense>
        <Body />
      </Suspense>
    </StepFrame>
  );
}
