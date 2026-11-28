import type { Metadata } from "next";
import { Band, Card, CtaBand, PageHero, type CardTone } from "@/components/site/blocks";
import { cn } from "@/components/ui/cn";
import site from "@/content/site.json";

const page = site.pages["real-dates"];
export const metadata: Metadata = { title: "Real dates", description: page.intro };
const TONES: CardTone[] = ["brand", "accent", "app"];

export default function RealDatesPage() {
  const sec = page.sections[0]!;
  return (
    <>
      <PageHero title={page.title} intro={page.intro} />
      <Band labelledBy="ways">
        <h2 id="ways" className="text-heading-m lg:text-heading-l">
          {sec.title}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {sec.items.map((it, i) => (
            <div
              key={it.title}
              className={cn(
                i === sec.items.length - 1 && sec.items.length % 2 === 1 && "lg:col-span-2",
              )}
            >
              <Card reveal={(i % 2) * 0.1} title={it.title} body={it.body} tone={TONES[i % 3]} />
            </div>
          ))}
        </div>
      </Band>
      <CtaBand title={page.closing.title} body={page.closing.body} />
    </>
  );
}
