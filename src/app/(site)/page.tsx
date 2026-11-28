import Link from "next/link";
import { Band, Card, CtaBand, PlanCard, StepNumber } from "@/components/site/blocks";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ProfileCard } from "@/components/ui/ProfileCard";
import site from "@/content/site.json";
import { appUrl } from "@/lib/site/urls";

const DATE_TONES = { brand: "brand", accent: "accent", surface: "surface" } as const;

/** Design: "Home — Desktop 1440" / "Home — Mobile 390". */
export default function HomePage() {
  const [line1, line2] = site.home.title.split("\n");
  return (
    <>
      <section className="bg-brand text-on-brand">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-6 px-4 py-12 lg:flex-row lg:items-center lg:gap-16 lg:px-16 lg:py-24 xl:px-30">
          <div className="flex flex-1 flex-col gap-6">
            <h1 className="text-display-l lg:text-display-xl">
              {line1} <br />
              {line2}
            </h1>
            <p className="max-w-[32.5rem] text-body-m lg:text-body-l">{site.home.intro}</p>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
              <a href={appUrl()} className={buttonClasses("primary", "lg", "w-full lg:w-auto")}>
                {site.cta}
              </a>
              <Link
                href="/how-it-works"
                className="hidden min-h-11 items-center text-label-m lg:inline-flex"
              >
                {site.home.secondaryCta}
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2 lg:pt-3">
              {site.home.trust.map((t, i) => (
                <li key={t} className={i === 2 ? "hidden lg:block" : undefined}>
                  <Badge tone="neutral">{t}</Badge>
                </li>
              ))}
            </ul>
          </div>
          <ProfileCard
            name="Temi"
            age={27}
            area="Yaba, Lagos"
            compatibility={82}
            isYourType
            topPick
            className="lg:w-[342px]"
          />
        </div>
      </section>

      <Band labelledBy="how-heading">
        <h2 id="how-heading" className="text-heading-l lg:text-display-l">
          {site.home.stepsHeading}
        </h2>
        <ol className="flex flex-col gap-4 lg:flex-row">
          {site.steps.map((s, i) => (
            <li
              key={s.title}
              className="flex flex-1 gap-4 lg:flex-col lg:gap-3 lg:rounded-lg lg:bg-app lg:p-6"
            >
              <StepNumber n={i + 1} />
              <div className="flex flex-col gap-1 lg:gap-3">
                <h3 className="text-heading-s">{s.title}</h3>
                <p className="text-body-s text-ink-muted">{s.short}</p>
              </div>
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
            <div key={s.title} className={i === 5 ? "hidden lg:block" : undefined}>
              <Card title={s.title} body={s.body} />
            </div>
          ))}
        </div>
      </Band>

      <Band labelledBy="dates-heading">
        <h2 id="dates-heading" className="text-heading-l lg:text-display-l">
          {site.home.datesHeading}
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {site.dateFeatures.map((d) => (
            <Card
              key={d.title}
              title={d.title}
              body={d.body}
              tone={DATE_TONES[d.tone as keyof typeof DATE_TONES]}
              large
              outlined={d.tone === "surface"}
            />
          ))}
        </div>
      </Band>

      <Band tone="app" labelledBy="pricing-heading">
        <h2 id="pricing-heading" className="text-heading-l lg:text-display-l">
          {site.home.pricingHeading}
        </h2>
        <div className="flex flex-col gap-6 lg:flex-row">
          <PlanCard plan={site.plans.free} dark={false} />
          <PlanCard plan={site.plans.plus} dark />
        </div>
      </Band>

      <CtaBand title={site.home.finalCta} />
    </>
  );
}
