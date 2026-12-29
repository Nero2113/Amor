"use client";

import { useState } from "react";
import { PhotoViewer } from "@/components/photos/PhotoViewer";
import { CassetteStrip } from "@/components/voice/CassetteStrip";
import app from "@/content/app.json";
import { PhotoCarousel } from "./PhotoCarousel";
import { Reel, StickyNote, type ScrapbookProfile } from "./ProfileScrapbook";
import { AboutMeStickers } from "./AboutMeStickers";
import { TasteStickers } from "./TasteStickers";
import { VerificationBadge } from "./VerificationBadge";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Design: full profile (owner request 2026-11-30). Everything about someone before you decide:
 * every photo big (tap for edge to edge), name, age, area, verified mark, what they love and
 * can't stand, all their prompts and their voice intro. Photos left and details right when
 * there's room (a laptop), one column on a phone. Nothing is shown for what they haven't added.
 */
export function FullProfile({
  profile,
  headingLevel = 2,
  place,
  compat,
}: {
  profile: ScrapbookProfile;
  headingLevel?: 1 | 2;
  /** Overrides the area line (the deck shows "Yaba · ~25 min away"). */
  place?: string;
  /** Your compatibility with them, and what you agree on (from the deck). */
  compat?: { percent: number | null; why: string[] };
}) {
  const [viewing, setViewing] = useState<number | null>(null);
  const { name = "", age, area, verified, prompts = [], voiceUrl, voiceIntroSeconds } = profile;
  const photos = (profile.photos ?? [])
    .filter((p): p is typeof p & { src: string } => !!p.src)
    .map((p, n) => ({ src: p.src, alt: `${name}, photo ${n + 1}`, kind: p.kind }));
  // Clips play in the carousel; only photos open full screen.
  const stills = photos.filter((p) => p.kind !== "video");
  const Title = headingLevel === 1 ? "h1" : "h2";
  return (
    <div data-testid="full-profile" className="@container w-full">
      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] @3xl:items-start @3xl:gap-8">
        <div className="mx-auto w-full max-w-[30rem] @3xl:sticky @3xl:top-0 @3xl:max-w-none">
          <PhotoCarousel
            photos={photos}
            name={name}
            onOpen={(n) => setViewing(stills.indexOf(photos[n]!))}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Title className="text-display-l text-ink">
              {name}
              {age ? `, ${age}` : ""}
            </Title>
            <div className="flex flex-wrap items-center gap-2 text-body-m text-ink-muted">
              {(place ?? area) && <span>{place ?? area}</span>}
              <VerificationBadge verified={!!verified} />
            </div>
          </div>
          {compat?.percent != null && (
            <p className="flex flex-wrap items-center gap-2 text-body-m text-ink">
              <span className="-rotate-1 rounded-full bg-highlight px-3 py-1 text-label-m text-ink">
                {app.discover.deck.compat.replace("{n}", String(compat.percent))}
              </span>
              {compat.why.length > 0 &&
                app.discover.deck.why.replace(
                  "{list}",
                  compat.why
                    .map(
                      (w) =>
                        app.discover.deck.whyNames[w as keyof typeof app.discover.deck.whyNames] ??
                        w,
                    )
                    .join(app.discover.deck.and),
                )}
            </p>
          )}
          {profile.bothAt && (
            <p
              data-testid="both-at"
              className="w-fit -rotate-1 rounded-[3px] bg-[#FFE7B8] px-3 py-1.5 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.12)]"
            >
              {app.events.bothAt.replace("{event}", profile.bothAt)}
            </p>
          )}
          <AboutMeStickers about={profile.aboutMe} />
          <TasteStickers label={app.profile.loves} tastes={profile.loves ?? []} kind="love" />
          <TasteStickers label={app.profile.hates} tastes={profile.hates ?? []} kind="hate" />
          {prompts.map((p, i) => (
            <StickyNote key={p.question} index={i}>
              <span className="text-label-s text-ink-muted">{p.question}</span>
              <span className="text-label-m text-ink">{p.answer}</span>
            </StickyNote>
          ))}
          {voiceUrl && (
            <CassetteStrip src={voiceUrl} durationS={voiceIntroSeconds} name={name} reel={<Reel />}>
              {`${app.profile.voice}${voiceIntroSeconds ? ` · ${clock(voiceIntroSeconds)}` : ""}`}
            </CassetteStrip>
          )}
        </div>
      </div>
      <PhotoViewer
        photos={stills}
        index={viewing}
        onIndex={setViewing}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}
