import type { Metadata } from "next";
import { Band, CtaBand } from "@/components/site/blocks";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Reveal } from "@/components/ui/Reveal";
import site from "@/content/site.json";
import { appUrl } from "@/lib/site/urls";

const page = site.pages.plus;
export const metadata: Metadata = { title: page.title, description: page.intro };

const [amount, unit] = site.plans.plus.price.split("/");

/** The website's Amor Plus page: what you get, Free vs Plus, the usual questions, and the way in. */
export default function PlusPage() {
  const cta = (extra?: string) => (
    <a href={appUrl("/plus?from=site")} className={buttonClasses("gold", "lg", cn("shine", extra))}>
      {page.cta}
    </a>
  );
  return (
    <>
      <section className="bg-doodle-dark bg-brand text-on-brand">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-6 px-4 py-12 lg:flex-row lg:items-center lg:gap-16 lg:px-16 lg:py-20 xl:px-30">
          <div className="flex flex-1 flex-col gap-5">
            <h1 className="animate-rise text-display-l lg:text-display-xl">{page.title}</h1>
            <p className="max-w-[34rem] text-body-m lg:text-body-l">{page.intro}</p>
            {cta("w-full lg:w-auto lg:self-start")}
          </div>
          <div className="relative mx-auto w-full max-w-[22rem] rotate-[1.5deg] rounded-[6px] bg-[linear-gradient(135deg,#FFD66B,#FFB547_55%,#E8A23A)] p-6 text-[#2E0A14] shadow-[0_10px_30px_rgba(0,0,0,0.35)] lg:mx-0">
            <span
              aria-hidden="true"
              className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-3 bg-[#FFE7B8]/80"
            />
            <h2 className="text-heading-m">{page.title}</h2>
            <p className="mt-2 text-display-l leading-none">{amount}</p>
            <p className="mt-1 text-body-s">
              /{unit} · {page.priceNote}
            </p>
            <ul className="mt-4 flex flex-col gap-1 text-label-m">
              {page.perks.slice(0, 4).map((p) => (
                <li key={p.title}>♥ {p.title}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Band labelledBy="plus-perks">
        <h2 id="plus-perks" className="text-heading-l lg:text-display-l">
          {page.perksTitle}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {page.perks.map((p, i) => (
            <li key={p.title} className="flex">
              <Reveal delay={(i % 3) * 0.08} className="flex flex-1">
                <div
                  className={cn(
                    "flex flex-1 flex-col gap-2 rounded-[3px] p-5 text-[#2E0A14] shadow-[0_3px_10px_rgba(46,10,20,0.12)]",
                    i % 2 ? "rotate-[0.8deg] bg-[#FFD9CC]" : "-rotate-[0.8deg] bg-[#FFE7B8]",
                  )}
                >
                  <span aria-hidden="true" className="text-heading-l">
                    {p.emoji}
                  </span>
                  <h3 className="text-heading-s">{p.title}</h3>
                  <p className="text-body-m">{p.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </Band>

      <Band tone="app" labelledBy="plus-compare">
        <h2 id="plus-compare" className="text-heading-l lg:text-display-l">
          {page.compare.title}
        </h2>
        <div className="overflow-x-auto rounded-[6px] bg-surface shadow-[0_4px_14px_rgba(46,10,20,0.12)]">
          <table
            className="w-full min-w-[20rem] border-collapse text-left text-body-s lg:text-body-m"
            aria-labelledby="plus-compare"
          >
            <thead>
              <tr className="border-b-2 border-line-subtle">
                <th scope="col" className="p-3 lg:p-4">
                  <span className="sr-only">Feature</span>
                </th>
                <th scope="col" className="p-3 text-label-m lg:p-4">
                  {page.compare.free}
                </th>
                <th scope="col" className="bg-[#FFE7B8] p-3 text-label-m text-[#2E0A14] lg:p-4">
                  ✨ {page.compare.plus}
                </th>
              </tr>
            </thead>
            <tbody>
              {page.compare.rows.map(([feature, free, plus]) => (
                <tr
                  key={feature}
                  className="border-b border-dashed border-line-subtle last:border-0"
                >
                  <th scope="row" className="p-3 font-normal text-ink lg:p-4">
                    {feature}
                  </th>
                  <td className="p-3 text-ink-muted lg:p-4">{free}</td>
                  <td className="bg-[#FFF6E0] p-3 text-label-s text-[#2E0A14] lg:p-4">{plus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {cta("self-start")}
      </Band>

      <Band labelledBy="plus-questions">
        <h2 id="plus-questions" className="text-heading-l lg:text-display-l">
          {page.questionsTitle}
        </h2>
        <dl className="grid gap-4 lg:grid-cols-2">
          {page.questions.map((q) => (
            <div key={q.q} className="rounded-[4px] bg-app p-5">
              <dt className="text-heading-s text-ink">{q.q}</dt>
              <dd className="mt-1 text-body-m text-ink-muted">{q.a}</dd>
            </div>
          ))}
        </dl>
      </Band>

      <CtaBand title={page.closing.title} body={page.closing.body} />
    </>
  );
}
