import type { Metadata } from "next";
import { Band, CtaBand, PageHero, StepNumber } from "@/components/site/blocks";
import { cn } from "@/components/ui/cn";
import site from "@/content/site.json";

const page = site.pages["how-it-works"];
export const metadata: Metadata = { title: page.title, description: page.intro };

export default function HowItWorksPage() {
  return (
    <>
      <PageHero title={page.title} intro={page.intro} />
      <Band className="gap-4">
        <ol className="flex flex-col gap-4">
          {site.steps.map((s, i) => (
            <li
              key={s.title}
              className={cn(
                "flex gap-4 rounded-lg p-4 lg:px-8 lg:py-6",
                i % 2 ? "bg-surface" : "bg-app",
              )}
            >
              <StepNumber n={i + 1} />
              <div className="flex flex-col gap-1.5">
                <h2 className="text-heading-s lg:text-heading-m">{s.title}</h2>
                <p className="text-body-m text-ink-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Band>
      <CtaBand title={page.closing.title} body={page.closing.body} />
    </>
  );
}
