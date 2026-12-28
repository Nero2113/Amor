"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { siteUrl } from "@/lib/site/urls";
import { useSeen } from "@/lib/ui/seen";

const U = app.consentUpdate;
const ITEM = app.onboarding.steps.consent.items[3]!;

/** Members who joined before the sensitive-data consent: asked once, at the top of the app. */
export function ConsentUpdate({ save }: { save: () => Promise<{ error?: string }> }) {
  const [ticked, setTicked] = useState(false);
  const [done, markDone] = useSeen("sensitive-consent");
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (done) return null;
  return (
    <section
      aria-labelledby="consent-update-title"
      className="mb-4 flex w-full max-w-[36rem] flex-col gap-2 self-center rounded-[4px] bg-[#FFE7B8] px-4 py-3 shadow-[0_2px_8px_rgba(46,10,20,0.12)]"
    >
      <h2 id="consent-update-title" className="text-label-l text-ink">
        🔒 {U.title}
      </h2>
      <p className="text-body-s text-ink">{U.body}</p>
      <a
        href={siteUrl("/privacy")}
        target="_blank"
        rel="noopener"
        className="inline-flex min-h-11 items-center self-start text-label-s text-ink-brand underline"
      >
        {U.read}
      </a>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-body-m text-ink">
        <input
          type="checkbox"
          checked={ticked}
          onChange={(e) => setTicked(e.target.checked)}
          className="mt-1 size-5 accent-[var(--color-bg-accent)]"
        />
        <span>{ITEM}</span>
      </label>
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      <Button
        type="button"
        disabled={!ticked || busy}
        className="self-start"
        onClick={() => {
          setBusy(true);
          setError(undefined);
          void save()
            .then((r) => {
              if (r.error) return setError(r.error);
              markDone();
              router.refresh();
            })
            .catch(() => setError(U.failed))
            .finally(() => setBusy(false));
        }}
      >
        {U.agree}
      </Button>
    </section>
  );
}
