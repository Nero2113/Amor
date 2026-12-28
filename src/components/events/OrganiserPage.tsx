"use client";

import { useState, useTransition } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { cityText } from "@/lib/cities/copy";
import { lagosLabel } from "@/lib/dates/times";
import type { EventsActions, OrganiserPageData } from "@/lib/events/types";
import { WhatsOn } from "./WhatsOn";

const O = app.organiserPage;

/** Design: an organiser's page. Their name and badge, Follow, what's coming up (as What's on) and past events. */
export function OrganiserPage({
  page,
  city,
  now,
  actions,
  follow,
}: {
  page: OrganiserPageData;
  city: string;
  now: string;
  actions: EventsActions;
  follow: (slug: string, on: boolean) => Promise<boolean>;
}) {
  const [following, setFollowing] = useState(page.following);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  return (
    <div className="flex w-full max-w-[44rem] flex-col gap-6 self-center">
      <header className="flex flex-col items-start gap-2">
        <h1 className="text-heading-l break-words text-ink lg:text-display-l">
          {page.organisation}
        </h1>
        <p className="-rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-1 text-label-s text-ink shadow-sm">
          {O.badge}
        </p>
        {page.followers !== null && (
          <p data-testid="followers" className="text-body-s text-ink-muted">
            {O.followers.replace("{n}", String(page.followers))}
          </p>
        )}
        {!page.mine && (
          <>
            <Button
              type="button"
              variant={following ? "secondary" : "gold"}
              aria-pressed={following}
              disabled={busy}
              onClick={() =>
                start(async () => {
                  const ok = await follow(page.slug, !following).catch(() => false);
                  setFailed(!ok);
                  if (ok) setFollowing(!following);
                })
              }
            >
              {following ? O.following : O.follow}
            </Button>
            <p className="text-body-s text-ink-muted">{O.followHint}</p>
            <FormError message={failed ? O.failed : undefined} />
          </>
        )}
      </header>
      <section aria-labelledby="organiser-upcoming" className="flex flex-col gap-3">
        <h2 id="organiser-upcoming" className="text-heading-m text-ink">
          {O.upcoming}
        </h2>
        <WhatsOn
          bare
          events={page.upcoming}
          empty={cityText(O.none, city)}
          actions={actions}
          now={now}
        />
      </section>
      {page.past.length > 0 && (
        <section aria-labelledby="organiser-past" className="flex flex-col gap-3">
          <h2 id="organiser-past" className="text-heading-m text-ink">
            {O.past}
          </h2>
          <ul className="flex flex-col divide-y divide-dashed divide-line rounded-[4px] bg-surface px-4 shadow-[0_2px_8px_rgba(46,10,20,0.1)]">
            {page.past.map((e) => (
              <li
                key={`${e.startsAt}${e.name}`}
                data-testid="past-event"
                className="flex flex-wrap justify-between gap-x-4 py-3"
              >
                <span className="min-w-0 text-body-m break-words text-ink">{e.name}</span>
                <span className="text-body-s text-ink-muted">
                  {lagosLabel(e.startsAt).split(", ")[0]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
