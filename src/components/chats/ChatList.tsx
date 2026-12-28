import { listPreview } from "@/lib/chats/thread";
import Link from "next/link";
import app from "@/content/app.json";
import { timeLeft } from "@/lib/chats/time";
import type { ChatSummary } from "@/lib/chats/types";
import { Avatar } from "./Avatar";

import { chatClock } from "@/lib/chats/clock";

const C = app.chats;
const when = (iso: string, now: Date) => {
  const day = (x: Date) => x.toLocaleDateString("en-GB", { timeZone: "Africa/Lagos" });
  const d = new Date(iso);
  // Today (in Lagos): the time, 24-hour like inside the chat; otherwise the date.
  if (day(d) === day(now)) return chatClock(iso);
  return d.toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" });
};

/** Design: the Chats tab. Each chat is a taped strip: their polaroid, name, the last message;
 *  a new match shows how long is left to say hi (the 72-hour rule). */
export function ChatList({ chats, now }: { chats: ChatSummary[]; now: Date }) {
  return (
    <ul aria-label={C.title} className="flex flex-col gap-3">
      {chats.map((c, i) => {
        const left = c.expiresAt ? timeLeft(c.expiresAt, now) : "";
        const name = c.person.deleted ? C.deleted : c.person.name;
        return (
          <li key={c.matchId}>
            <Link
              href={`/chats/${c.matchId}`}
              className={`flex items-center gap-3 rounded-[4px] bg-surface px-3 py-3 shadow-[0_2px_8px_rgba(46,10,20,0.1)] transition-transform hover:-rotate-[0.4deg] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${i % 2 ? "rotate-[0.3deg]" : "-rotate-[0.3deg]"}`}
            >
              <Avatar photo={c.person.photo} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-heading-s text-ink">{name}</span>
                  {!left && (
                    <span className="shrink-0 text-label-s text-ink-muted">
                      {when(c.lastAt, now)}
                    </span>
                  )}
                </span>
                {left ? (
                  <span className="flex flex-wrap items-center gap-2 text-label-s">
                    <span className="rounded-full bg-[#FFE7B8] px-2 py-0.5 text-ink">{left}</span>
                    <span className="text-ink-brand">{C.sayHi}</span>
                  </span>
                ) : (
                  <span className="truncate text-body-s text-ink-muted">
                    {c.last && listPreview(c.last)}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
