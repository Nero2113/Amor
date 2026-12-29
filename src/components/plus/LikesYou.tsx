"use client";

import { matchChatPath } from "@/lib/chats/thread";
import { useState } from "react";
import Link from "next/link";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Liker, LikesYouActions } from "@/lib/plus/types";

const L = app.plus.likes;
const TILTS = ["-rotate-2", "rotate-[1.5deg]", "-rotate-1", "rotate-2"];

/** Design: Likes you. With Plus, everyone who liked you as polaroids with Like back / Pass; without, the count
 *  and blank polaroid shapes (never a photo, never a name). */
export function LikesYou({
  count,
  likers,
  failed = false,
  actions,
}: {
  count: number;
  /** null: no Plus (only the count is shown). */
  likers: Liker[] | null;
  /** Loading Likes you failed: say so, rather than showing "no likes". */
  failed?: boolean;
  actions: LikesYouActions;
}) {
  const [people, setPeople] = useState(likers ?? []);
  const [matched, setMatched] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const n = likers ? people.length : count;
  const heading = n === 1 ? L.countOne : L.count.replace("{n}", String(n));
  return (
    <section aria-labelledby="likes-you" className="flex flex-col gap-3">
      <h2 id="likes-you" className="text-heading-m text-ink">
        {L.title}
      </h2>
      {n === 0 && !matched ? (
        <p className="text-body-m text-ink-muted">{L.none}</p>
      ) : (
        <p className="text-label-l text-ink">{heading}</p>
      )}
      {matched && (
        <p
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] bg-[#FFE7B8] px-4 py-2 text-label-m text-ink"
        >
          {L.matched}
          <Link
            href={matchChatPath(matched)}
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-4 text-label-m text-on-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {app.discover.match.sayHi} →
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      {failed ? (
        <p role="alert" className="text-body-m text-ink-muted">
          {L.loadError}
        </p>
      ) : likers === null ? (
        count > 0 && (
          <>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4" aria-hidden="true">
              {Array.from({ length: Math.min(count, 8) }, (_, i) => (
                <li
                  key={i}
                  data-testid="liker-locked"
                  className={cn(
                    "aspect-[4/5] rounded-[3px] bg-white p-1.5 shadow",
                    TILTS[i % TILTS.length],
                  )}
                >
                  <div className="flex h-full items-center justify-center rounded-[2px] bg-[repeating-linear-gradient(135deg,#FCE3D6_0_8px,#F8D2C1_8px_16px)] text-heading-l text-ink-muted">
                    ?
                  </div>
                </li>
              ))}
            </ul>
            <Link
              href="/plus"
              className="inline-flex min-h-11 w-fit items-center rounded-[3px] bg-[#FFD66B] px-4 text-label-m text-ink shadow focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {L.unlock}
            </Link>
          </>
        )
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p, i) => (
            <li
              key={p.id}
              data-testid="liker"
              className={cn(
                "flex flex-col gap-2 rounded-[3px] bg-white p-2 pb-3 shadow-[0_3px_10px_rgba(46,10,20,0.16)]",
                TILTS[i % TILTS.length],
              )}
            >
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2px] bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]">
                {p.photo && (
                  <CroppedPhoto
                    src={p.photo.url}
                    alt=""
                    width={p.photo.width}
                    height={p.photo.height}
                    crop={p.photo.crop}
                  />
                )}
              </div>
              <p className="text-label-l text-ink">
                {p.name}, {p.age}
              </p>
              <p className="text-body-s text-ink-muted">{p.place}</p>
              {p.note && (
                <p className="rounded-[2px] bg-[#FFF8EC] px-2 py-1 text-body-s text-ink">
                  “{p.note}”
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="gold"
                  onClick={() =>
                    void actions.likeBack(p.id).then((r) => {
                      if (r.error) return setError(r.error);
                      setPeople((all) => all.filter((x) => x.id !== p.id));
                      if (r.matchId !== undefined) setMatched(r.matchId);
                    })
                  }
                >
                  {L.likeBack.replace("{name}", p.name)}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    void actions.pass(p.id).then((r) => {
                      if (r.error) return setError(r.error);
                      setPeople((all) => all.filter((x) => x.id !== p.id));
                    })
                  }
                >
                  {L.pass.replace("{name}", p.name)}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
