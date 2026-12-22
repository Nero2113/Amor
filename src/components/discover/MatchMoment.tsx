"use client";

import { matchChatPath } from "@/lib/chats/thread";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { FallingHearts } from "@/components/onboarding/FallingHearts";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { MatchPhoto } from "@/lib/matches/data";

const M = app.discover.match;
const fill = (s: string, name: string) => s.replace("{name}", name);

function Polaroid({
  photo,
  label,
  tilt,
}: {
  photo?: MatchPhoto | null;
  label: string;
  tilt: string;
}) {
  return (
    <div
      className={cn(
        "w-36 rounded-[3px] bg-surface p-2 pb-6 shadow-[0_8px_20px_rgba(0,0,0,0.35)] sm:w-44",
        tilt,
      )}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-[2px] bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]">
        {photo && (
          <CroppedPhoto
            src={photo.url}
            alt={label}
            width={photo.width}
            height={photo.height}
            crop={photo.crop}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Design: "It's a match" (scrapbook). Your photo and theirs taped together, hearts falling
 * (still for people who prefer reduced motion), "Keep swiping" or see their profile.
 */
export function MatchMoment({
  match,
  me,
  onClose,
}: {
  match: {
    matchId: string;
    person: { id: string; name: string; photo?: MatchPhoto | null };
  } | null;
  me?: MatchPhoto | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (match && !d.open) d.showModal();
    if (!match && d.open) d.close();
  }, [match]);
  return (
    <dialog
      ref={ref}
      aria-label={M.title}
      data-testid="match-moment"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-brand-strong p-0 text-on-brand backdrop:bg-[#2E0A14]/70 open:flex"
    >
      {match && (
        <div className="relative flex w-full flex-col items-center justify-center gap-6 overflow-hidden px-6 py-10 text-center">
          <FallingHearts />
          <div className="relative flex items-center justify-center">
            <Polaroid
              photo={me}
              label="You"
              tilt="-rotate-6 translate-x-3 motion-safe:animate-drop-in"
            />
            <Polaroid
              photo={match.person.photo}
              label={match.person.name}
              tilt="rotate-6 -translate-x-3 motion-safe:animate-drop-in [animation-delay:150ms]"
            />
            <span
              aria-hidden="true"
              className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 -rotate-3 bg-highlight/85"
            />
          </div>
          <h2 className="text-display-l text-on-brand">{M.title}</h2>
          <p className="text-body-l text-on-brand/90">{fill(M.body, match.person.name)}</p>
          <p className="-rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink shadow-[0_2px_6px_rgba(0,0,0,0.25)]">
            {M.chatSoon}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button
              type="button"
              variant="gold"
              onClick={() => {
                onClose(); // seen
                router.push(matchChatPath(match.matchId));
              }}
            >
              {M.sayHi}
            </Button>
            <Button href={`/people/${match.person.id}`} variant="secondary">
              {fill(M.seeProfile, match.person.name)}
            </Button>
            <Button type="button" variant="primary" onClick={onClose}>
              {M.keepSwiping}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
