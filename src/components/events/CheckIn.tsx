"use client";

import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { normaliseCode } from "@/lib/events/code";
import type { EventsActions } from "@/lib/events/types";

const E = app.events;

/** Check in with the code on the event's poster. Amor never asks where you are. */
export function CheckInForm({
  actions,
  initialCode = "",
}: {
  actions: EventsActions;
  initialCode?: string;
}) {
  const [code, setCode] = useState(normaliseCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string>();
  const [error, setError] = useState<string>();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setBusy(true);
        setError(undefined);
        void actions
          .checkIn(code)
          .then((r) => {
            if (r.result === "ok") setDone(E.ok.replace("{event}", r.name ?? ""));
            else setError(r.result === "own" ? E.own : r.result === "paused" ? E.paused : E.wrong);
          })
          .catch(() => setError(E.wrong))
          .finally(() => setBusy(false));
      }}
    >
      <label className="flex flex-col gap-1 text-label-m text-ink">
        {E.codeLabel}
        <input
          value={code}
          autoCapitalize="characters"
          autoComplete="off"
          inputMode="text"
          maxLength={9}
          onChange={(e) => setCode(normaliseCode(e.target.value))}
          className="min-h-14 rounded-md border border-line bg-app px-3 text-center font-mono text-heading-m tracking-[0.3em] uppercase"
        />
        <span className="text-body-s text-ink-muted">{E.codeHint}</span>
      </label>
      <FormError message={error} />
      {done && (
        <p
          role="status"
          className="-rotate-1 rounded-[3px] bg-highlight px-3 py-2 text-label-m text-ink"
        >
          {done}
        </p>
      )}
      <Button type="submit" disabled={busy || code.length < 6} className="self-start">
        {E.submit}
      </Button>
      <p className="text-body-s text-ink-muted">{E.privacy}</p>
    </form>
  );
}
