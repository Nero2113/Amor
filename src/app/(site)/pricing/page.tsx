import Link from "next/link";
import type { Metadata } from "next";
import { Band, Card, CtaBand, PageHero, PlanCard } from "@/components/site/blocks";
import site from "@/content/site.json";

const page = site.pages.pricing;
export const metadata: Metadata = { title: "Pricing", description: page.intro };

export default function PricingPage() {
  return (
    <>
      <PageHero title={page.title} intro={page.intro} />
      <Band>
        <h2 className="sr-only">Plans</h2>
        <div className="flex flex-col gap-6 lg:flex-row">
          <PlanCard plan={site.plans.free} dark={false} large />
          <PlanCard plan={site.plans.plus} dark>
            <Link
              href="/plus"
              className="mt-auto inline-flex min-h-11 items-center self-start border-b-2 border-dashed border-on-brand-accent text-label-m text-on-brand-accent hover:border-solid"
            >
              {site.plans.more}
            </Link>
          </PlanCard>
        </div>
      </Band>
      <Band tone="app">
        <h2 className="sr-only">Good to know</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {page.notes.map((n) => (
            <Card reveal key={n.title} title={n.title} body={n.body} />
          ))}
        </div>
      </Band>
      <CtaBand title={site.home.finalCta} />
    </>
  );
}
