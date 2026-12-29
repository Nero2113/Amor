"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { PRIVACY_VERSION } from "@/lib/onboarding/versions";
import { siteUrl } from "@/lib/site/urls";
import { useSeen } from "@/lib/ui/seen";

const P = app.policyUpdate;
const LINK = "inline-flex min-h-11 items-center text-label-s text-ink-brand underline";

/** After the Privacy policy or Terms change in a way that matters: told once, at the top of the app. */
export function PolicyUpdate({
  save,
  version = PRIVACY_VERSION,
}: {
  save: () => Promise<{ error?: string }>;
  /** Which policy version this notice is about: a newer one shows again. */
  version?: string;
}) {
  const [done, markDone] = useSeen(`policy:${version}`);
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (done) return null;
  return (
    <section
      aria-labelledby="policy-update-title"
      className="mb-4 flex w-full max-w-[36rem] flex-col gap-2 self-center rounded-[4px] bg-[#FFE7B8] px-4 py-3 shadow-[0_2px_8px_rgba(46,10,20,0.12)]"
    >
      <h2 id="policy-update-title" className="text-label-l text-ink">
        {P.title}
      </h2>
      <p className="text-body-s text-ink">{P.body}</p>
      <p className="flex flex-wrap gap-x-4">
        <a href={siteUrl("/privacy")} target="_blank" rel="noopener" className={LINK}>
          {P.privacy}
        </a>
        <a href={siteUrl("/terms")} target="_blank" rel="noopener" className={LINK}>
          {P.terms}
        </a>
      </p>
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      <Button
        type="button"
        disabled={busy}
        className="self-start"
        onClick={() => {
          setBusy(true);
          setError(undefined);
          void save()
            .then((r) => {
              if (r.error) return setError(r.error);
              markDone(); // gone on every tab at once, then the pages catch up
              router.refresh();
            })
            .catch(() => setError(P.failed))
            .finally(() => setBusy(false));
        }}
      >
        {P.ok}
      </Button>
    </section>
  );
}
