import type { Metadata } from "next";
import { withBusiness } from "@/lib/site/business";
import { Band, CtaBand, PageHero } from "@/components/site/blocks";
import { ChevronDownIcon } from "@/components/ui/icons";
import site from "@/content/site.json";

const page = site.pages.faq;
export const metadata: Metadata = { title: "FAQ", description: withBusiness(page.intro) };

export default function FaqPage() {
  return (
    <>
      <PageHero title={page.title} intro={withBusiness(page.intro)} />
      <Band className="gap-3">
        <h2 className="sr-only">Questions</h2>
        {page.items.map((it, i) => (
          <details
            key={it.q}
            open={i === 0}
            className="group rounded-lg bg-surface ring-[1.5px] ring-line-subtle ring-inset open:bg-app"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-4 lg:px-6 [&::-webkit-details-marker]:hidden">
              <span className="flex-1 text-heading-s text-ink">{it.q}</span>
              <ChevronDownIcon
                width={20}
                height={20}
                className="shrink-0 text-ink-brand transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="px-4 pb-4 text-body-m text-ink-muted lg:px-6">{it.a}</p>
          </details>
        ))}
      </Band>
      <CtaBand title={site.home.finalCta} />
    </>
  );
}
