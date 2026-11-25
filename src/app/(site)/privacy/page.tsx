import type { Metadata } from "next";
import { Band, PageHero } from "@/components/site/blocks";
import site from "@/content/site.json";

const page = site.pages.privacy;
export const metadata: Metadata = { title: page.title, description: page.intro };

/** Placeholder legal text: NDPA-shaped, marked as needing legal review before launch. */
export default function LegalPage() {
  return (
    <>
      <PageHero title={page.title} intro={page.intro} draft={page.draft} />
      <Band className="gap-7">
        {page.legal.map((s) => (
          <section key={s.title} className="flex max-w-[47.5rem] flex-col gap-2">
            <h2 className="text-heading-m">{s.title}</h2>
            <p className="text-body-m text-ink-muted">{s.body}</p>
          </section>
        ))}
      </Band>
    </>
  );
}
