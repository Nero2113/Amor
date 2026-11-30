import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { cn } from "@/components/ui/cn";
import { NAV_ITEMS } from "@/components/ui/nav-items";
import app from "@/content/app.json";
import { timeLeft } from "@/lib/chats/time";
import { loadMatches, type Match } from "@/lib/matches/data";
import { createServerClient } from "@/lib/supabase/server";

const tab = NAV_ITEMS.find((t) => t.href === "/likes")!;
const L = app.likes;
export const metadata: Metadata = { title: tab.label };
const TILTS = ["-rotate-2", "rotate-[1.5deg]", "-rotate-1", "rotate-2"];

async function Matches() {
  await connection();
  const supabase = await createServerClient();
  let matches: Match[] = [];
  try {
    matches = await loadMatches(supabase);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  if (!matches.length)
    return (
      <div
        data-testid="matches-empty"
        className="mx-auto flex max-w-md flex-col items-center gap-3 pt-8 text-center"
      >
        <p className="-rotate-1 rounded-[3px] bg-[#FFE7B8] px-5 py-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
          <span className="block text-heading-s text-ink">{L.emptyTitle}</span>
          <span className="mt-1 block text-body-m text-ink-muted">{L.emptyBody}</span>
        </p>
      </div>
    );
  const now = new Date();
  return (
    <ul
      className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4"
      data-testid="matches"
    >
      {matches.map((m, i) => (
        <li key={m.matchId}>
          <Link
            href={`/people/${m.person.id}`}
            aria-label={L.open.replace("{name}", m.person.name)}
            className={cn(
              "relative block animate-drop-in rounded-[3px] bg-surface p-2 pb-3 shadow-[0_3px_10px_rgba(46,10,20,0.16)] transition-transform hover:rotate-0",
              TILTS[i % TILTS.length],
            )}
            style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}
          >
            <span
              aria-hidden="true"
              className="absolute -top-2 left-1/2 h-4 w-12 -translate-x-1/2 -rotate-3 bg-highlight/80"
            />
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2px] bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]">
              {m.person.photo && (
                <CroppedPhoto
                  src={m.person.photo.url}
                  alt=""
                  width={m.person.photo.width}
                  height={m.person.photo.height}
                  crop={m.person.photo.crop}
                />
              )}
            </div>
            <span className="mt-2 block text-label-m text-ink">
              {m.person.name}, {m.person.age}
            </span>
            {m.expiresAt && timeLeft(m.expiresAt, now) && (
              <span className="mt-1 inline-block rounded-full bg-[#FFE7B8] px-2 py-0.5 text-label-s text-ink">
                {L.left.replace("{time}", timeLeft(m.expiresAt, now))}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Design: Likes tab = your matches (owner, 2026-11-30). "Who liked you" is Amor Plus (Phase 7). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <div>
        <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{L.title}</h1>
        <p className="mt-1 text-body-m text-ink-muted">{L.body}</p>
      </div>
      <Suspense>
        <Matches />
      </Suspense>
    </div>
  );
}
