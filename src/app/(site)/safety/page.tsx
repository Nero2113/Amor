import type { Metadata } from "next";
import { Band, Card, CtaBand, PageHero } from "@/components/site/blocks";
import site from "@/content/site.json";

const page = site.pages.safety;
export const metadata: Metadata = { title: "Safety", description: page.intro };

export default function SafetyPage() {
  return (
    <>
      <PageHero title={page.title} intro={page.intro} />
      {page.sections.map((sec, si) => {
        const id = `safety-${si}`;
        const band = si % 2 ? "app" : "surface";
        return (
          <Band key={sec.title} tone={band} labelledBy={id}>
            <h2 id={id} className="text-heading-m lg:text-heading-l">
              {sec.title}
            </h2>
            {"items" in sec && sec.items && (
              <div className="grid gap-4 lg:grid-cols-2">
                {sec.items.map((it) => (
                  <Card
                    reveal
                    key={it.title}
                    title={it.title}
                    body={it.body}
                    tone={band === "app" ? "surface" : "app"}
                  />
                ))}
              </div>
            )}
            {"rows" in sec && sec.rows && (
              <dl className="overflow-hidden rounded-lg bg-surface ring-[1.5px] ring-line-subtle ring-inset">
                {sec.rows.map((r) => (
                  <div
                    key={r.label}
                    className="flex flex-col gap-1 border-t border-line-subtle px-4 py-4 first:border-t-0 lg:flex-row lg:gap-8 lg:px-8"
                  >
                    <dt className="text-label-m lg:w-[18.75rem] lg:shrink-0">{r.label}</dt>
                    <dd className="text-body-m text-ink-muted">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Band>
        );
      })}
      <CtaBand title={page.closing.title} body={page.closing.body} />
    </>
  );
}
