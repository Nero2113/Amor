import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FiltersSheet } from "@/components/discover/FiltersSheet";
import { loadPrefs } from "@/lib/discover/data";
import { createServerClient } from "@/lib/supabase/server";
import { DeckPreview } from "@/components/discover/DeckPreview";
import { NAV_ITEMS } from "@/components/ui/nav-items";
import app from "@/content/app.json";

const tab = NAV_ITEMS.find((t) => t.href === "/discover")!;
export const metadata: Metadata = { title: tab.label };

const LIKE =
  "M12 19s-6.2-3.9-8-7.4C2.8 9 4.4 6 7.3 6c1.8 0 3.1.9 4.7 2.7C13.6 6.9 14.9 6 16.7 6c2.9 0 4.5 3 3.3 5.6C18.2 15.1 12 19 12 19Z";
const PASS = "M6 6l12 12M18 6 6 18";

function Label({
  text,
  path,
  tilt,
  tone,
}: {
  text: string;
  path: string;
  tilt: string;
  tone: string;
}) {
  return (
    <span
      className={`relative inline-flex items-center gap-2 rounded-sm px-4 py-2 text-label-m text-ink shadow-[0_3px_8px_rgba(46,10,20,0.15)] before:absolute before:-top-2 before:left-3 before:h-3.5 before:w-9 before:-rotate-6 before:bg-highlight/80 before:content-[''] ${tilt} ${tone}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
      {text}
    </span>
  );
}

async function Filters() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;
  let prefs;
  try {
    prefs = await loadPrefs(supabase, uid);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e); // the deck still works without the filters button
    return null;
  }
  return <FiltersSheet prefs={prefs} />;
}

/** Design: "Discover — Mobile 390". Until the deck arrives (Phase 3) it shows a scrapbook
 *  preview of how it will work. */
export default function Page() {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch overflow-x-clip lg:self-center">
      <div className="flex items-center justify-between gap-4">
        <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{tab.label}</h1>
        <Suspense>
          <Filters />
        </Suspense>
      </div>
      <div className="grid flex-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <DeckPreview />
        <div className="relative z-10 flex flex-col gap-5">
          <div
            data-testid="sticky-note"
            className="flex animate-stick-on rotate-[-1.5deg] flex-col gap-2 rounded-[3px] bg-[#FFE7B8] px-5 py-4 shadow-[0_3px_10px_rgba(46,10,20,0.14)] [animation-delay:400ms]"
          >
            <p className="text-heading-s text-ink">{app.discover.note}</p>
            <p className="text-body-m text-ink-muted">{app.discover.body}</p>
          </div>
          <div className="flex flex-wrap gap-4 pt-1">
            <Label text={app.discover.like} path={LIKE} tilt="-rotate-2" tone="bg-accent" />
            <Label text={app.discover.pass} path={PASS} tilt="rotate-[1.5deg]" tone="bg-surface" />
          </div>
        </div>
      </div>
    </div>
  );
}
