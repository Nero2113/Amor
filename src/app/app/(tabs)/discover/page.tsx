import Link from "next/link";
import { myCity } from "@/lib/cities/data";
import { cityText } from "@/lib/cities/copy";
import { CityGate } from "@/components/cities/CityGate";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DiscoverDeck } from "@/components/discover/DiscoverDeck";
import { FiltersSheet } from "@/components/discover/FiltersSheet";
import { DateNight } from "@/components/discover/DateNight";
import { Nudge } from "@/components/discover/Nudge";
import { PlusBar } from "@/components/plus/PlusBar";
import { boostAction } from "@/lib/plus/actions";
import { loadPerks, loadPlus } from "@/lib/plus/data";
import { NAV_ITEMS } from "@/components/ui/nav-items";
import app from "@/content/app.json";
import { isDateNight } from "@/lib/dates/night";
import { swipingNowAction } from "@/lib/dates/night-actions";
import { loadPrefs } from "@/lib/discover/data";
import { loadDeck, loadTopPicks, type DeckCard } from "@/lib/discover/deck";
import { loadMatches, loadUnseenMatchIds, type Match, type MatchPhoto } from "@/lib/matches/data";
import { loadPhotos } from "@/lib/photos/data";
import { createServerClient } from "@/lib/supabase/server";

const tab = NAV_ITEMS.find((t) => t.href === "/discover")!;
export const metadata: Metadata = { title: tab.label };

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
  return <FiltersSheet prefs={prefs} city={(await myCity(supabase)).name} />;
}

/** Values not answered, or no type yet: a gentle note above the deck. */
async function MatchingNudge() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;
  const [{ count }, { data: type }] = await Promise.all([
    supabase
      .from("values_answers")
      .select("question_id", { count: "exact", head: true })
      .eq("user_id", uid),
    supabase.from("my_type").select("user_id").eq("user_id", uid).maybeSingle(),
  ]);
  return <Nudge values={(count ?? 0) < 5} type={!type} />;
}

/** Friday 7–11pm in Lagos: the date-night banner with a rounded live count. */
async function Night() {
  await connection();
  if (!isDateNight(new Date())) return null;
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("swiping_now");
  if (error) console.error(error); // the banner still shows, without a number
  return <DateNight initial={typeof data === "number" ? data : null} refresh={swipingNowAction} />;
}

/** Amor Plus members: Super Likes left this week, and Boost. */
async function Plus() {
  await connection();
  const supabase = await createServerClient();
  let perks = null;
  try {
    if ((await loadPlus(supabase)).active) perks = await loadPerks(supabase);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e); // Discover works without the strip
  }
  return perks && <PlusBar perks={perks} actions={{ boost: boostAction }} />;
}

async function Cards() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  let cards: DeckCard[] | null = null;
  let picks: DeckCard[] = [];
  let me: MatchPhoto | null = null;
  let waiting: Match[] = [];
  try {
    // Picks first: choosing today's picks takes them out of the deck.
    picks = await loadTopPicks(supabase);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e); // the deck still works without the board
  }
  try {
    cards = await loadDeck(supabase);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  try {
    // For "It's a match": your photo, and matches you haven't seen the moment for yet.
    const [mine, unseen, matches] = await Promise.all([
      uid ? loadPhotos(supabase, uid) : Promise.resolve([]),
      loadUnseenMatchIds(supabase),
      loadMatches(supabase),
    ]);
    const main = mine.find((p) => p.position === 1);
    me = main ? { url: main.url, width: main.width, height: main.height, crop: main.crop } : null;
    waiting = matches.filter((m) => unseen.includes(m.matchId)).reverse();
  } catch (e) {
    unstable_rethrow(e);
    console.error(e); // the deck still works without the moment
  }
  if (!cards)
    return (
      <p role="alert" className="max-w-[22rem] text-center text-body-m text-ink-muted">
        {app.discover.deck.loadError}
      </p>
    );
  return <DiscoverDeck initial={cards} picks={picks} me={me} waiting={waiting} />;
}

/** "Events in {city}": a way into What's on. */
async function EventsLink() {
  await connection();
  const city = await myCity(await createServerClient());
  return (
    <Link
      href="/events"
      className="flex w-fit items-center gap-2 rounded-[3px] bg-surface px-3 py-2 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.12)] hover:bg-[#FFE7B8]"
    >
      <span aria-hidden="true">🎟️</span> {cityText(app.events.link, city.name)}
      <span className="text-body-s text-ink-muted max-sm:hidden">· {app.events.linkBody}</span>
    </Link>
  );
}

/** Design: Discover (scrapbook deck). People close to you come up more often. */
export default function Page() {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch overflow-x-clip lg:self-center">
      <div className="flex items-center justify-between gap-4">
        <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{tab.label}</h1>
        <Suspense>
          <Filters />
        </Suspense>
      </div>
      <Suspense>
        <CityGate>
          <Suspense>
            <Night />
          </Suspense>
          <Suspense>
            <Plus />
          </Suspense>
          <Suspense>
            <MatchingNudge />
          </Suspense>
          <Suspense>
            <EventsLink />
          </Suspense>
          <Suspense>
            <Cards />
          </Suspense>
        </CityGate>
      </Suspense>
    </div>
  );
}
