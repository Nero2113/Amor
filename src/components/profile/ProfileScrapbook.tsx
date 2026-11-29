import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

/**
 * Design: "Profile — Mobile 390" / "Profile — Desktop 1440" (Scrapbook, owner's pick):
 * taped polaroids, prompt answers on sticky notes, the voice intro as a cassette.
 * Anything not filled in yet shows as an empty slot inviting the person to add it.
 */
export type ScrapbookProfile = {
  name?: string;
  age?: number;
  area?: string;
  verified?: boolean;
  /** Up to 3 are shown. `src` missing = a sunset placeholder (no real person). */
  photos?: { src?: string }[];
  prompts?: { question: string; answer: string }[];
  voiceIntroSeconds?: number;
  myType?: string[];
};

const POLAROIDS = [
  "left-[2%] top-4 w-[48%] h-[11.5rem] rotate-[-6deg]",
  "left-[44%] top-0 w-[40%] h-[9.5rem] rotate-[5deg]",
  "left-[60%] top-[6.5rem] w-[36%] h-[6.5rem] rotate-[-3deg]",
];
const NOTES = ["bg-[#FFE7B8] rotate-[-1.5deg]", "bg-[#FFD9CC] rotate-[1.2deg]"];
const SUNSETS = [
  "bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)]",
  "bg-[linear-gradient(170deg,#FFB547,#FF6B4A_55%,#6B1D2F)]",
  "bg-[linear-gradient(200deg,#FFD9CC,#E0482B)]",
];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Polaroid({
  index,
  label,
  photo,
}: {
  index: number;
  label: string;
  photo?: { src?: string };
}) {
  return (
    <div
      data-testid="polaroid"
      className={cn(
        "absolute animate-drop-in rounded-sm bg-surface p-1.5 pb-5 shadow-[0_3px_10px_rgba(46,10,20,0.18)]",
        "before:absolute before:-top-2 before:left-1/2 before:h-3.5 before:w-10 before:-translate-x-1/2 before:rotate-[-4deg] before:bg-highlight/75",
        POLAROIDS[index],
      )}
      style={{ animationDelay: `${index * 140}ms` }}
    >
      {photo ? (
        photo.src ? (
          // eslint-disable-next-line @next/next/no-img-element -- member photos come from Storage (task 6)
          <img
            src={photo.src}
            alt={label}
            // Any photo shape fills the frame: cropped to cover, never stretched, kept
            // a little above centre where faces usually are.
            className="size-full rounded-[2px] object-cover object-[50%_35%]"
          />
        ) : (
          <div
            role="img"
            aria-label={label}
            className={cn("size-full rounded-[2px]", SUNSETS[index])}
          />
        )
      ) : (
        <div className="flex size-full items-center justify-center rounded-[2px] border-2 border-dashed border-line text-label-s text-ink-muted">
          {index === 0 ? app.profile.addPhotos : "+"}
        </div>
      )}
    </div>
  );
}

function StickyNote({ index, children }: { index: number; children: ReactNode }) {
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

function Reel() {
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
}: {
  profile: ScrapbookProfile;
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
    myType = [],
  } = profile;
  const Title = headingLevel === 1 ? "h1" : "h2";
  const who = name ?? "Your";
  return (
    <div data-testid="scrapbook" className="@container w-full max-w-[60rem]">
      {/* Two columns only when the scrapbook itself is wide (not the screen): it also sits
          in the narrow onboarding column on PC. */}
      <div className="grid gap-6 @3xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] @3xl:items-start @3xl:gap-12">
        <div className="relative mx-auto h-[13.5rem] w-full max-w-[22rem] @3xl:h-[18rem] @3xl:max-w-none">
          {[0, 1, 2].map((i) => (
            <Polaroid
              key={i}
              index={i}
              photo={photos[i]}
              label={`${name ?? who}, photo ${i + 1}`}
            />
          ))}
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
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-label-s",
                    verified ? "bg-brand text-on-brand" : "bg-highlight text-on-accent",
                  )}
                >
                  {verified ? app.profile.verified : app.profile.notVerified}
                </span>
              </div>
            </div>
          )}

          {prompts.length > 0 ? (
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

          <div
            data-testid="cassette"
            className="flex items-center gap-3 rounded-md bg-brand-strong px-4 py-3 text-label-s text-on-brand"
          >
            <Reel />
            <span className="flex-1 text-center">
              {voiceIntroSeconds
                ? `${app.profile.voice} · ${clock(voiceIntroSeconds)}`
                : app.profile.addVoice}
            </span>
            <Reel />
          </div>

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
