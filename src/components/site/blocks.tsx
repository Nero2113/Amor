import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Reveal } from "@/components/ui/Reveal";
import site from "@/content/site.json";
import { appUrl } from "@/lib/site/urls";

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
        pattern === "dark" && "animate-doodle-drift bg-doodle-dark",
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
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{title}</h1>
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
      className={cn(
        "flex flex-col gap-2 rounded-lg p-4 lg:px-8 lg:py-6",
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

/** Design: numbered step dot. */
export function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-label-m text-on-brand"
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
}: {
  plan: { title: string; price: string; items: string[] };
  dark: boolean;
  large?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col gap-4 rounded-lg p-6 lg:p-8",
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
    </div>
  );
}
