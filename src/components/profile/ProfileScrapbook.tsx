import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Taste } from "@/lib/tastes/data";
import { AboutMeStickers } from "./AboutMeStickers";
import { TasteStickers } from "./TasteStickers";
import { CassetteStrip } from "@/components/voice/CassetteStrip";
import { VerificationBadge } from "./VerificationBadge";
import { ScrapbookPhotos, type ScrapbookPhoto } from "./ScrapbookPhotos";

/**
 * Design: "Profile — Mobile 390" / "Profile — Desktop 1440" (Scrapbook, owner's pick):
 * taped polaroids, prompt answers on sticky notes, the voice intro as a cassette.
 * Anything not filled in yet shows as an empty slot inviting the person to add it.
 */
export type ScrapbookProfile = {
  /** "You were both at {event}" (an event you both checked in to, in the last 14 days). */
  bothAt?: string | null;
  name?: string;
  age?: number;
  area?: string;
  verified?: boolean;
  /** Up to 3 are shown, with the member's chosen crop. `src` missing = a sunset placeholder. */
  photos?: ScrapbookPhoto[];
  prompts?: { question: string; answer: string }[];
  voiceIntroSeconds?: number;
  /** A private link to the voice intro; with it, the cassette plays. */
  voiceUrl?: string;
  myType?: string[];
  /** What they love and can't stand (stickers). */
  loves?: Taste[];
  hates?: Taste[];
  /** Height, style, personality (never build). */
  aboutMe?: { height?: string; style?: string; personality: string[] };
};

const NOTES = ["bg-[#FFE7B8] rotate-[-1.5deg]", "bg-[#FFD9CC] rotate-[1.2deg]"];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function StickyNote({ index, children }: { index: number; children: ReactNode }) {
  return (
    <div
      data-testid="sticky-note"
      className={cn(
        "flex animate-stick-on flex-col gap-1 rounded-[3px] px-4 py-3 shadow-[0_2px_6px_rgba(46,10,20,0.12)]",
        NOTES[index % NOTES.length],
      )}
      style={{ animationDelay: `${450 + index * 120}ms` }}
    >
      {children}
    </div>
  );
}

export function Reel() {
  // A cassette reel: a gold ring with a hub and three spokes, turning slowly.
  return (
    <svg
      aria-hidden="true"
      data-reel
      viewBox="0 0 24 24"
      className="size-6 animate-reel-spin text-highlight"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 9.8V5.6M13.9 13.1l3.6 2.1M10.1 13.1l-3.6 2.1" />
    </svg>
  );
}

export function ProfileScrapbook({
  profile,
  actions,
  headingLevel = 2,
  viewer = "self",
}: {
  profile: ScrapbookProfile;
  /** "self": your own scrapbook, with empty slots inviting you to fill them in.
   *  "other": how other members see it, with nothing shown for what isn't there. */
  viewer?: "self" | "other";
  /** Buttons under the scrapbook (Edit profile, Sign out). */
  actions?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  const {
    name,
    age,
    area,
    verified,
    photos = [],
    prompts = [],
    voiceIntroSeconds,
    voiceUrl,
    myType = [],
    loves = [],
    hates = [],
  } = profile;
  const Title = headingLevel === 1 ? "h1" : "h2";
  const who = name ?? "Your";
  return (
    <div data-testid="scrapbook" className="@container w-full max-w-[60rem]">
      {/* Two columns only when the scrapbook itself is wide (not the screen): it also sits
          in the narrow onboarding column on PC. */}
      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] @3xl:items-start @3xl:gap-12">
        <div className="relative mx-auto h-[13.5rem] w-full max-w-[22rem] @3xl:h-[18rem] @3xl:max-w-none">
          <ScrapbookPhotos
            invite={viewer === "self"}
            photos={photos}
            labels={[1, 2, 3].map((n) => `${name ?? who}, photo ${n}`)}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {name && (
            <div className="flex flex-col gap-2">
              <Title className="text-display-l text-ink">
                {name}
                {age ? `, ${age}` : ""}
              </Title>
              <div className="flex flex-wrap items-center gap-2 text-body-m text-ink-muted">
                {area && <span>{area}</span>}
                <VerificationBadge verified={!!verified} />
              </div>
            </div>
          )}

          {prompts.length === 0 && viewer === "other" ? null : prompts.length > 0 ? (
            prompts.map((p, i) => (
              <StickyNote key={p.question} index={i}>
                <span className="text-label-s text-ink-muted">{p.question}</span>
                <span className="text-label-m text-ink">{p.answer}</span>
              </StickyNote>
            ))
          ) : (
            <StickyNote index={0}>
              <span className="text-label-m text-ink-muted">{app.profile.addPrompt}</span>
            </StickyNote>
          )}

          {(viewer === "self" || voiceUrl) && (
            <CassetteStrip
              src={voiceUrl}
              durationS={voiceIntroSeconds}
              name={name ?? ""}
              reel={<Reel />}
            >
              {voiceIntroSeconds
                ? `${app.profile.voice} · ${clock(voiceIntroSeconds)}`
                : app.profile.addVoice}
            </CassetteStrip>
          )}

          <AboutMeStickers about={profile.aboutMe} />
          <TasteStickers label={app.profile.loves} tastes={loves} kind="love" />
          <TasteStickers label={app.profile.hates} tastes={hates} kind="hate" />
          {viewer === "self" && name && loves.length === 0 && (
            <a
              href="/profile/tastes"
              className="self-start rounded-full border-2 border-dashed border-line-strong px-3 py-1.5 text-label-m text-ink-brand focus-visible:outline-3 focus-visible:outline-focus"
            >
              + {app.profile.addTastes}
            </a>
          )}

          {myType.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-label-s text-ink-muted">{app.profile.myType}</span>
              <div className="flex flex-wrap gap-2">
                {myType.map((t) => (
                  <span
                    key={t}
                    className="rotate-[-1deg] rounded-full border-2 border-dashed border-line-strong bg-surface px-3 py-1 text-label-s text-ink-brand"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {actions && <div className="flex flex-wrap items-center gap-3 pt-1">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
