"use client";

import { useState } from "react";
import { emergencyNumbers } from "@/lib/cities/copy";
import { Sheet } from "@/components/discover/Sheet";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const H = app.dates.homeSafe;
export type Checkin = { planId: string; otherName: string; spotName: string };

/**
 * Design: "Home safe?" after a date, as a sticky note at the top of the app. Yes closes it;
 * I need help shows emergency numbers and what to do. Nobody else is ever told automatically.
 */
export function HomeSafe({
  checkins,
  answer,
  cityId = "lagos",
}: {
  checkins: Checkin[];
  /** The member's city: the state emergency line is shown only where we've confirmed it. */
  cityId?: string;
  answer: (planId: string, a: "safe" | "help") => Promise<unknown>;
}) {
  const [done, setDone] = useState<string[]>([]);
  const [helping, setHelping] = useState(false);
  const current = checkins.find((c) => !done.includes(c.planId));
  if (!current) return null;
  const title = H.title.replace("{name}", current.otherName);
  return (
    <section
      aria-label={title}
      className="mx-auto mb-4 w-full max-w-[44rem] -rotate-[0.4deg] rounded-[3px] bg-[#FFE7B8] px-4 py-3 shadow-[0_4px_12px_rgba(46,10,20,0.15)]"
    >
      <h2 className="text-heading-s text-ink">
        <span aria-hidden="true">🏠 </span>
        {title}
      </h2>
      <p className="text-body-s text-ink-muted">{H.body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => {
            setDone((d) => [...d, current.planId]);
            void answer(current.planId, "safe").catch(() => {});
          }}
        >
          {H.yes}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setHelping(true);
            void answer(current.planId, "help").catch(() => {});
          }}
        >
          {H.help}
        </Button>
      </div>
      <Sheet open={helping} onClose={() => setHelping(false)} label={H.helpTitle}>
        <div className="flex flex-col gap-4 px-5 pt-12 pb-6">
          <h2 className="text-heading-m text-ink">{H.helpTitle}</h2>
          <p className="text-body-m text-ink">{H.helpBody}</p>
          <ul className="flex flex-col gap-2">
            {emergencyNumbers(cityId).map(([n, what]) => (
              <li key={n}>
                <a
                  href={`tel:${n}`}
                  className="flex min-h-11 items-center gap-3 rounded-[3px] bg-surface px-4 py-2 shadow-[0_2px_6px_rgba(46,10,20,0.12)]"
                >
                  <span className="text-heading-m text-ink-brand">{n}</span>
                  <span className="text-body-s text-ink">{what}</span>
                </a>
              </li>
            ))}
          </ul>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-body-s text-ink">
            {H.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </Sheet>
    </section>
  );
}
