"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { pushState, turnPushOff, turnPushOn, type PushState } from "@/lib/push/client";

const P = app.settings.push;

/** Turn web push on or off for this device (the switches below choose which kinds). */
export function PushCard() {
  const [state, setState] = useState<PushState>("loading");
  const [error, setError] = useState<string>();
  useEffect(() => {
    void pushState()
      .then((st) => setState(st === "iphone" ? "unsupported" : st))
      .catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    setError(undefined);
    try {
      setState(await turnPushOn());
    } catch {
      setError(P.failed);
    }
  }
  async function turnOff() {
    setError(undefined);
    try {
      setState(await turnPushOff());
    } catch {
      setError(P.failed);
    }
  }

  return (
    <section
      aria-labelledby="push-title"
      data-testid="push-card"
      className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
    >
      <h2 id="push-title" className="text-heading-s text-ink">
        {P.title}
      </h2>
      <p className="text-body-s text-ink-muted">{P.body}</p>
      <p role="status" className="text-body-s text-ink">
        {state === "on"
          ? P.on
          : state === "blocked"
            ? P.blocked
            : state === "unsupported"
              ? P.unsupported
              : state === "notReady"
                ? P.notReady
                : ""}
      </p>
      {state === "off" && (
        <Button type="button" onClick={() => void turnOn()} className="self-start">
          {P.turnOn}
        </Button>
      )}
      {state === "on" && (
        <Button type="button" variant="ghost" onClick={() => void turnOff()} className="self-start">
          {P.turnOff}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      <p className="text-label-s text-ink-muted">{P.iphone}</p>
    </section>
  );
}
