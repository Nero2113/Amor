import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { CodeForm } from "@/components/auth/CodeForm";
import app from "@/content/app.json";
import { PENDING_COOKIE, readPending } from "@/lib/auth/pending";

export const metadata: Metadata = { title: app.code.title };

const [before, after] = app.code.body.split("{email}");

/** Shows which address the code went to (read from the short-lived sign-in cookie). */
async function SentTo() {
  const pending = readPending((await cookies()).get(PENDING_COOKIE)?.value);
  return (
    <p className="text-body-m text-ink-muted">
      {before}
      <strong className="font-semibold text-ink">{pending?.email ?? "your email"}</strong>
      {after}
    </p>
  );
}

/** Design: "Enter code — Mobile 390". */
export default function CodePage() {
  return (
    <main className="bg-doodle-light flex min-h-dvh flex-col gap-6 bg-app px-4 py-4 lg:items-center lg:justify-center lg:px-16">
      <div className="flex w-full max-w-[27.5rem] flex-col gap-6 lg:rounded-lg lg:bg-surface lg:p-8 lg:shadow-sm">
        <Link
          href="/sign-in"
          aria-label={app.code.back}
          className="-ml-2 inline-flex size-11 items-center justify-center rounded-md text-ink hover:bg-surface lg:hidden"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="m15 5-7 7 7 7"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
        <div className="animate-rise flex flex-col gap-2">
          <h1 className="text-heading-l text-ink lg:text-display-l">{app.code.title}</h1>
          <Suspense
            fallback={
              <p className="text-body-m text-ink-muted">
                {before}your email{after}
              </p>
            }
          >
            <SentTo />
          </Suspense>
        </div>
        <CodeForm />
      </div>
    </main>
  );
}
