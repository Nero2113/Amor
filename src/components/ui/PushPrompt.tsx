"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { pushState, turnPushOn, type PushState } from "@/lib/push/client";

const P = app.pushPrompt;
const LATER_KEY = "amor-push-later";
const WEEK = 7 * 24 * 60 * 60 * 1000;

function laterRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(LATER_KEY) ?? 0);
    return at > 0 && Date.now() - at < WEEK;
  } catch {
    return false;
  }
}

export type PushPromptActions = {
  state: () => Promise<PushState>;
  turnOn: () => Promise<PushState>;
};
const REAL: PushPromptActions = { state: pushState, turnOn: turnPushOn };

/** "Allow notifications", offered up front at the top of the app (not only in Settings). Shows
 *  until notifications are on; "Not now" hides it for a week. */
export function PushPrompt({ actions = REAL }: { actions?: PushPromptActions }) {
  const [state, setState] = useState<PushState | "hidden" | "done">("loading");
  const [error, setError] = useState(false);
  useEffect(() => {
    void actions
      .state()
      .then((s) => setState(laterRecently() ? "hidden" : s))
      .catch(() => setState("hidden"));
  }, [actions]);

  const ready = <span data-testid="push-prompt-ready" hidden />;
  if (state === "done")
    return (
      <p role="status" className="w-full max-w-[36rem] self-center text-body-s text-ink-muted">
        {P.done}
      </p>
    );
  if (state !== "off" && state !== "iphone") return state === "loading" ? null : ready;

  const later = () => {
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {
      // private mode: it just comes back next time
    }
    setState("hidden");
  };
  return (
    <section
      aria-labelledby="push-prompt-title"
      data-testid="push-prompt"
      className="mb-4 flex w-full max-w-[36rem] -rotate-[0.3deg] flex-col gap-2 self-center rounded-[4px] bg-[#FFE7B8] px-4 py-3 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
    >
      {ready}
      <h2 id="push-prompt-title" className="text-label-l text-ink">
        🔔 {P.title}
      </h2>
      <p className="text-body-s text-ink">{state === "iphone" ? P.iphone : P.body}</p>
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {app.settings.push.failed}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {state === "off" && (
          <Button
            type="button"
            onClick={() => {
              setError(false);
              void actions
                .turnOn()
                .then((s) => setState(s === "on" ? "done" : s === "blocked" ? "blocked" : "off"))
                .catch(() => setError(true));
            }}
          >
            {P.allow}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={later}>
          {P.later}
        </Button>
      </div>
    </section>
  );
}
