import Link from "next/link";
import { Band, Card, CtaBand, PlanCard, StepNumber } from "@/components/site/blocks";
import { Badge } from "@/components/ui/Badge";
import { FloatingHearts } from "@/components/ui/FloatingHearts";
import { Reveal } from "@/components/ui/Reveal";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { HeroCollage } from "@/components/site/HeroCollage";
import site from "@/content/site.json";
import { appUrl } from "@/lib/site/urls";

const DATE_TONES = { brand: "brand", accent: "accent", surface: "surface" } as const;

/** Design: "Home — Desktop 1440" / "Home — Mobile 390". */
export default function HomePage() {
  const [line1, line2] = site.home.title.split("\n");
  return (
    <>
      <section data-testid="home-hero" className="bg-brand bg-doodle-dark text-on-brand">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-6 px-4 py-12 lg:flex-row lg:items-center lg:gap-16 lg:px-16 lg:py-24 xl:px-30">
          <div className="flex flex-1 flex-col gap-6">
            <h1 className="text-display-l lg:text-display-xl">
              <span className="block animate-rise">{line1} </span>
              <span className="block animate-rise [animation-delay:150ms]">{line2}</span>
            </h1>
            <p className="max-w-[32.5rem] animate-fade text-body-m [animation-delay:350ms] lg:text-body-l">
              {site.home.intro}
            </p>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
              <a
                href={appUrl()}
                data-testid="hero-cta"
                className={buttonClasses(
                  "primary",
                  "lg",
                  "shine w-full animate-fade [animation-delay:500ms] lg:w-auto",
                )}
              >
                {site.cta}
              </a>
              <div className="hidden lg:block">
                <Link
                  href="/how-it-works"
                  className="inline-flex min-h-11 items-center border-b-2 border-dashed border-accent px-1 text-label-m transition-colors hover:border-solid"
                >
                  {site.home.secondaryCta}
                </Link>
              </div>
            </div>
            <ul className="flex flex-wrap gap-2 lg:pt-3">
              {site.home.trust.map((t, i) => (
                <li key={t} className={i === 2 ? "hidden lg:block" : undefined}>
                  <Badge tone="neutral">{t}</Badge>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative mx-auto w-full max-w-[342px] lg:mx-0 lg:w-[342px]">
            <FloatingHearts />
            <div data-testid="floating-card" className="animate-float">
              <HeroCollage />
            </div>
          </div>
        </div>
      </section>

      <Band labelledBy="how-heading">
        <h2 id="how-heading" className="text-heading-l lg:text-display-l">
          {site.home.stepsHeading}
        </h2>
        <ol className="flex flex-col gap-4 lg:flex-row">
          {site.steps.map((s, i) => (
            <li key={s.title} className="flex flex-1">
              <Reveal delay={i * 0.1} className="flex flex-1">
                {/* Sticky notes, alternating yellow and pink, each at its own angle. */}
                <div
                  data-testid="step-note"
                  className={cn(
                    "flex flex-1 gap-4 rounded-[3px] p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)] transition-[rotate] duration-200 lg:flex-col lg:gap-3 lg:p-6 lg:hover:rotate-0",
                    i % 2 ? "rotate-[1deg] bg-[#FFD9CC]" : "-rotate-[1deg] bg-[#FFE7B8]",
                  )}
                >
                  <StepNumber n={i + 1} />
                  <div className="flex flex-col gap-1 lg:gap-3">
                    <h3 className="text-heading-s">{s.title}</h3>
                    <p className="text-body-s text-ink-muted">{s.short}</p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </Band>

      <Band tone="app" labelledBy="safety-heading">
        <div className="flex flex-col gap-3">
          <h2 id="safety-heading" className="text-heading-l lg:text-display-l">
            {site.home.safetyHeading}
          </h2>
          <p className="hidden text-body-l text-ink-muted lg:block">{site.home.safetyIntro}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {site.safety.map((s, i) => (
            <Reveal
              key={s.title}
              delay={(i % 3) * 0.1}
              className={i === 5 ? "hidden lg:block" : undefined}
            >
              <Card title={s.title} body={s.body} />
            </Reveal>
          ))}
        </div>
      </Band>

      <Band labelledBy="dates-heading">
        <h2 id="dates-heading" className="text-heading-l lg:text-display-l">
          {site.home.datesHeading}
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {site.dateFeatures.map((d, i) => (
            <Reveal key={d.title} delay={i * 0.1}>
              <Card
                title={d.title}
                body={d.body}
                tone={DATE_TONES[d.tone as keyof typeof DATE_TONES]}
                large
                outlined={d.tone === "surface"}
              />
            </Reveal>
          ))}
        </div>
      </Band>

      <Band tone="app" labelledBy="pricing-heading">
        <h2 id="pricing-heading" className="text-heading-l lg:text-display-l">
          {site.home.pricingHeading}
        </h2>
        <div className="flex flex-col gap-6 lg:flex-row">
          <Reveal className="flex flex-1">
            <PlanCard plan={site.plans.free} dark={false} />
          </Reveal>
          <Reveal delay={0.12} className="flex flex-1">
            <PlanCard plan={site.plans.plus} dark>
              <Link
                href="/plus"
                className="mt-auto inline-flex min-h-11 items-center self-start border-b-2 border-dashed border-on-brand-accent text-label-m text-on-brand-accent hover:border-solid"
              >
                {site.plans.more}
              </Link>
            </PlanCard>
          </Reveal>
        </div>
      </Band>

      <CtaBand title={site.home.finalCta} />
    </>
  );
}
