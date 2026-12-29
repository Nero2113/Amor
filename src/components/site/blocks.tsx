import type { CSSProperties, ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Reveal } from "@/components/ui/Reveal";
import site from "@/content/site.json";
import { appUrl } from "@/lib/site/urls";

/**
 * Scrapbook touches (owner asked for the website to be as creative as the profile):
 * cards are taped notes with a slight tilt that straighten on hover. The tilt comes from
 * the title, so it is the same on every visit and on every device.
 */
const TILTS = [-1, 0.6, -0.5, 1, -0.8, 0.4];
export function tiltFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return TILTS[Math.abs(h) % TILTS.length];
}
export const TAPE =
  "before:pointer-events-none before:absolute before:-top-2.5 before:left-1/2 before:h-4 before:w-14 before:-translate-x-1/2 before:-rotate-3 before:bg-highlight/75 before:content-['']";
const NOTE =
  "relative rotate-(--tilt) shadow-[0_3px_10px_rgba(46,10,20,0.12)] transition-[rotate,translate] duration-200 lg:hover:-translate-y-1 lg:hover:rotate-0";

/** Design: a full-width band with page padding. */
export function Band({
  tone = "surface",
  className,
  children,
  labelledBy,
  pattern,
  testId,
}: {
  tone?: "surface" | "app" | "brand" | "brand-strong";
  className?: string;
  children: ReactNode;
  labelledBy?: string;
  /** Doodle background: light (wine ink, for peach/white) or dark (cream ink, for wine). */
  pattern?: "light" | "dark";
  testId?: string;
}) {
  const bg = {
    surface: "bg-surface",
    app: "bg-app",
    brand: "bg-brand",
    "brand-strong": "bg-brand-strong",
  }[tone];
  return (
    <section
      aria-labelledby={labelledBy}
      data-testid={testId}
      className={cn(
        bg,
        pattern === "light" && "bg-doodle-light",
        pattern === "dark" && "bg-doodle-dark",
      )}
    >
      <div
        className={cn(
          "mx-auto flex max-w-[90rem] flex-col gap-6 px-4 py-10 lg:gap-8 lg:px-16 lg:py-20 xl:px-30",
          className,
        )}
      >
        {children}
      </div>
    </section>
  );
}

/** A coral hand-drawn line that draws itself under a page title. */
export function DoodleUnderline() {
  return (
    <svg
      data-testid="doodle-underline"
      aria-hidden="true"
      viewBox="0 0 240 16"
      className="h-4 w-44 text-accent lg:w-60"
      fill="none"
    >
      <path
        d="M4 10c34-7 70-8 104-3s64 6 96 0c10-2 20-3 32-2"
        pathLength={1}
        stroke="currentColor"
        strokeWidth={4.5}
        strokeLinecap="round"
        className="animate-draw [stroke-dasharray:1]"
      />
    </svg>
  );
}

/** Design: "Page hero" (peach band, H1 + intro). */
export function PageHero({
  title,
  intro,
  draft,
}: {
  title: string;
  intro: string;
  draft?: string;
}) {
  return (
    <Band tone="app" pattern="light" testId="page-hero" className="gap-3 lg:gap-4">
      {draft && (
        <p className="self-start rounded-md bg-highlight px-4 py-2 text-label-s text-on-accent">
          {draft}
        </p>
      )}
      <div className="flex flex-col">
        <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{title}</h1>
        <DoodleUnderline />
      </div>
      <p className="max-w-[45rem] text-body-m text-ink-muted lg:text-body-l">{intro}</p>
    </Band>
  );
}

const CARD_TONES = {
  surface: "bg-surface text-ink",
  app: "bg-app text-ink",
  brand: "bg-brand text-on-brand",
  accent: "bg-accent text-on-accent",
} as const;
export type CardTone = keyof typeof CARD_TONES;

/** Design: content card (title + text). */
export function Card({
  title,
  body,
  tone = "surface",
  headingLevel = 3,
  large = false,
  outlined = false,
  reveal,
}: {
  title: string;
  body: string;
  tone?: CardTone;
  headingLevel?: 2 | 3;
  large?: boolean;
  outlined?: boolean;
  /** Slide up when scrolled into view (value = delay in seconds). */
  reveal?: boolean | number;
}) {
  const H = `h${headingLevel}` as "h2" | "h3";
  const muted = tone === "surface" || tone === "app";
  const card = (
    <div
      data-testid="note-card"
      style={{ "--tilt": `${tiltFor(title)}deg` } as CSSProperties}
      className={cn(
        "flex flex-col gap-2 rounded-md p-4 pt-5 lg:px-8 lg:py-6",
        NOTE,
        TAPE,
        CARD_TONES[tone],
        outlined && "ring-[1.5px] ring-line-subtle ring-inset",
      )}
    >
      <H className={large ? "text-heading-m" : "text-heading-s"}>{title}</H>
      <p className={cn("text-body-m", muted && "text-ink-muted")}>{body}</p>
    </div>
  );
  if (reveal === undefined || reveal === false) return card;
  return <Reveal delay={typeof reveal === "number" ? reveal : 0}>{card}</Reveal>;
}

/** Design: "Closing CTA" (deep-wine band). */
export function CtaBand({ title, body }: { title: string; body?: string }) {
  return (
    <Band
      tone="brand-strong"
      pattern="dark"
      testId="cta-band"
      className="items-start text-on-brand lg:items-center lg:text-center"
    >
      <h2 className="text-heading-l lg:text-display-l">{title}</h2>
      {body && <p className="text-body-l">{body}</p>}
      <a href={appUrl()} className={buttonClasses("primary", "lg", "shine w-full lg:w-auto")}>
        {site.cta}
      </a>
    </Band>
  );
}

/** Design: numbered step, a hand-drawn-looking gold badge with a dashed ring. */
export function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 -rotate-6 place-items-center rounded-full bg-highlight text-label-m text-on-accent outline-2 outline-offset-2 outline-brand outline-dashed"
    >
      {n}
    </span>
  );
}

/** Design: plan card (Free forever / Amor Plus). */
export function PlanCard({
  plan,
  dark,
  large,
  children,
}: {
  plan: { title: string; price: string; items: string[] };
  dark: boolean;
  large?: boolean;
  /** Extra at the bottom (e.g. a link to the Amor Plus page). */
  children?: ReactNode;
}) {
  return (
    <div
      data-testid="note-card"
      style={{ "--tilt": `${dark ? 0.8 : -0.6}deg` } as CSSProperties}
      className={cn(
        "flex flex-1 flex-col gap-4 rounded-md p-6 lg:p-8",
        NOTE,
        TAPE,
        dark ? "bg-brand text-on-brand" : large ? "bg-app text-ink" : "bg-surface text-ink",
      )}
    >
      <h3 className="text-heading-m">{plan.title}</h3>
      <p
        className={cn(
          "text-heading-l lg:text-display-l",
          dark ? "text-on-brand-accent" : "text-ink-brand",
        )}
      >
        {plan.price}
      </p>
      <ul className="flex flex-col gap-2">
        {plan.items.map((it) => (
          <li key={it} className="text-body-m">
            <span aria-hidden="true">✓&nbsp;&nbsp;</span>
            {it}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
