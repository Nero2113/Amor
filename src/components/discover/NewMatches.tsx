"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { setChatsDot } from "@/components/ui/chats-dot";
import app from "@/content/app.json";
import { matchChatPath } from "@/lib/chats/thread";
import type { MatchPhoto } from "@/lib/matches/data";

const N = app.discover.newMatches;

export type NewMatch = {
  matchId: string;
  person: { id: string; name: string; photo?: MatchPhoto | null };
};

/** Matches someone completed while you weren't swiping: a quiet strip above the deck (never a
 *  takeover). "Say hi" opens the chat; ✕ hides it. Either way it's seen and won't come back. */
export function NewMatches({
  initial,
  onSeen,
}: {
  initial: NewMatch[];
  onSeen: (matchId: string) => unknown;
}) {
  const [list, setList] = useState(initial);
  useEffect(() => {
    if (initial.length) setChatsDot(true);
  }, [initial.length]);
  if (!list.length) return null;
  const hide = (id: string) => {
    void onSeen(id);
    setList((l) => l.filter((m) => m.matchId !== id));
  };
  return (
    <section
      aria-label={N.title}
      data-testid="new-matches"
      className="flex w-full max-w-[36rem] flex-col gap-2 self-center"
    >
      {list.map((m) => (
        <div
          key={m.matchId}
          className="flex animate-rise items-center gap-3 rounded-[4px] bg-[#FFE7B8] py-2 pr-1 pl-2 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
        >
          <span
            className="relative size-11 shrink-0 overflow-hidden rounded-full bg-surface"
            aria-hidden="true"
          >
            {m.person.photo && (
              <CroppedPhoto
                src={m.person.photo.url}
                alt=""
                width={m.person.photo.width}
                height={m.person.photo.height}
                crop={m.person.photo.crop}
                className="size-full"
              />
            )}
          </span>
          <p className="min-w-0 flex-1 text-label-m text-ink">
            {N.one.replace("{name}", m.person.name)}
          </p>
          <Link
            href={matchChatPath(m.matchId)}
            onClick={() => void onSeen(m.matchId)}
            aria-label={N.sayHi.replace("{name}", m.person.name)}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-brand px-4 text-label-m text-on-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {app.discover.match.sayHi}
          </Link>
          <button
            type="button"
            onClick={() => hide(m.matchId)}
            aria-label={N.later.replace("{name}", m.person.name)}
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-focus"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      ))}
    </section>
  );
}
