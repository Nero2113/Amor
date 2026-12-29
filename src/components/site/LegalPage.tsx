import { boldParts } from "@/lib/site/bold";
import { Band, PageHero } from "@/components/site/blocks";
import site from "@/content/site.json";
import { withBusiness } from "@/lib/site/business";

type Legal = {
  title: string;
  intro: string;
  draft: string;
  legal: { title: string; body: string }[];
};

/** Who runs Amor and how to reach us: on every legal page and in the footer. */
export function BusinessDetails({
  className,
  testId = "business-details",
}: {
  className?: string;
  testId?: string;
}) {
  return (
    <p data-testid={testId} className={className}>
      {withBusiness(site.business.line)}
    </p>
  );
}

/** A legal page (privacy, terms, refunds, cookies): marked as a draft until a lawyer has reviewed it. */
export function LegalPage({ page }: { page: Legal }) {
  return (
    <>
      <PageHero title={page.title} intro={page.intro} draft={page.draft} />
      <Band className="gap-7">
        {page.legal.map((s) => (
          <section key={s.title} className="flex max-w-[47.5rem] flex-col gap-2">
            <h2 className="text-heading-m">{s.title}</h2>
            <p className="text-body-m text-ink-muted">
              {boldParts(withBusiness(s.body)).map((part, i) =>
                part.bold ? (
                  <strong key={i} className="font-bold text-ink">
                    {part.text}
                  </strong>
                ) : (
                  part.text
                ),
              )}
            </p>
          </section>
        ))}
        <section className="flex max-w-[47.5rem] flex-col gap-2">
          <h2 className="text-heading-m">{site.business.label}</h2>
          <BusinessDetails className="text-body-m text-ink-muted" />
        </section>
      </Band>
    </>
  );
}
