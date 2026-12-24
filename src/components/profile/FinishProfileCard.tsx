import Link from "next/link";
import app from "@/content/app.json";
import type { Step } from "@/lib/onboarding/steps";

const F = app.profile.finish;
type Part = keyof typeof F.parts;

/** "Finish your profile": the parts skipped at sign-up, each linking straight to its page. */
export function FinishProfileCard({ missing }: { missing: Step[] }) {
  const parts = missing.filter((m): m is Part => m in F.parts);
  if (!parts.length) return null;
  return (
    <section
      data-testid="finish-profile"
      aria-labelledby="finish-profile-title"
      className="relative -rotate-[0.5deg] rounded-[4px] bg-[#FFE7B8] px-5 pt-6 pb-5 shadow-[0_3px_10px_rgba(46,10,20,0.12)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-6 h-4 w-14 -rotate-3 bg-[#FFD9CC]"
      />
      <h2 id="finish-profile-title" className="text-heading-s text-ink">
        {F.title}
      </h2>
      <p className="mt-1 text-body-s text-ink-muted">{F.body}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {parts.map((part) => (
          <li key={part}>
            <Link
              href={`/profile/${part}`}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-dashed border-line-strong bg-surface px-4 text-label-m text-ink-brand hover:border-accent focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              + {F.parts[part]}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
