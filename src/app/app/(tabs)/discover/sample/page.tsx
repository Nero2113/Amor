import type { Metadata } from "next";
import { Waiting } from "@/components/cities/Waiting";
import { CITY_NAMES, isCityId } from "@/lib/cities/types";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DateNight } from "@/components/discover/DateNight";
import { SamplePlusBar } from "./SamplePlusBar";
import { Nudge } from "@/components/discover/Nudge";
import { SampleFilters } from "./SampleFilters";
import { DealbreakerNote } from "@/components/discover/DealbreakerNote";
import { SampleDeck } from "@/components/discover/SampleDeck";
import type { DeckCard } from "@/lib/discover/deck";

export const metadata: Metadata = { title: "Discover preview", robots: { index: false } };

/** The deck with made-up cards and scenery photos (no real people), for design reviews.
 *  Swiping works on screen; nothing is saved and nobody real is liked (no server calls). Hidden in production unless SHOW_DESIGN=1. */
const SAMPLE_CARDS: DeckCard[] = [
  {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Chioma",
    age: 27,
    place: "Yaba · your area",
    verified: true,
    note: "Party jollof or nothing. Suya at Yaba this weekend?",
    photo: {
      url: "/samples/palm-tall.jpg",
      width: 800,
      height: 1400,
      crop: { x: 0.5, y: 0.4, zoom: 1 },
    },
    prompt: {
      question: "My perfect Lagos Saturday looks like…",
      answer: "Beach in the morning, owambe at night.",
    },
    compat: 82,
    why: ["kids", "family"],
    yourType: true,
  },
  {
    id: "00000000-0000-4000-8000-0000000000c2",
    name: "Tolu",
    age: 29,
    place: "Surulere · ~10 min away",
    verified: false,
    note: "Send me 5k for transport and I'll come and see you 😉",
    noteFlags: ["money"],
    superLike: true,
    compat: 64,
    why: [],
    photo: {
      url: "/samples/lagoon-wide.jpg",
      width: 1600,
      height: 900,
      crop: { x: 0.4, y: 0.5, zoom: 1 },
    },
    prompt: { question: "Jollof, fried rice or ofada?", answer: "Ofada with ayamase. Fight me." },
  },
  {
    id: "00000000-0000-4000-8000-0000000000c3",
    name: "Ngozi",
    age: 31,
    place: "Lekki Phase 1 · ~1 hr 10 min away",
    verified: true,
    note: null,
    photo: null,
    prompt: null,
  },
];

/** Today's Top Picks for the preview (made-up people, scenery photos). */
const SAMPLE_PICKS: DeckCard[] = [
  ["Bisi", 26, 91, "palm-tall"],
  ["Kemi", 28, 88, "lagoon-wide"],
  ["Femi", 30, 84, "palm-tall"],
  ["Zainab", 25, 79, "lagoon-wide"],
  ["Uche", 32, null, "palm-tall"],
].map(([name, age, compat, photo], i) => ({
  id: `00000000-0000-4000-8000-0000000000d${i + 1}`,
  name: name as string,
  age: age as number,
  place: "Lagos",
  verified: i % 2 === 0,
  note: null,
  photo: {
    url: `/samples/${photo}.jpg`,
    width: photo === "palm-tall" ? 800 : 1600,
    height: photo === "palm-tall" ? 1400 : 900,
    crop: { x: 0.5, y: 0.45, zoom: 1 },
  },
  prompt: null,
  compat: compat as number | null,
  why: compat ? ["family"] : [],
}));

/** `?night=140` shows the date-night banner as on a Friday evening (`?night=0`: a quiet one). */
/** `?plus=1`: an Amor Plus member's strip (Super Likes left this week, Boost). */
/** `?matched=Tolu`: a match Tolu completed while you were away (the quiet strip). */
async function Deck({ searchParams }: { searchParams: Promise<{ matched?: string }> }) {
  const { matched } = await searchParams;
  const name = matched?.replace(/[^\p{L} '-]/gu, "").slice(0, 20);
  return (
    <SampleDeck
      cards={SAMPLE_CARDS}
      picks={SAMPLE_PICKS}
      me={{
        url: "/samples/lagoon-wide.jpg",
        width: 1600,
        height: 900,
        crop: { x: 0.5, y: 0.5, zoom: 1 },
      }}
      waiting={
        name
          ? [
              {
                matchId: "sample-new",
                person: {
                  id: "sample",
                  name,
                  photo: {
                    url: "/samples/palm-tall.jpg",
                    width: 800,
                    height: 1400,
                    crop: { x: 0.5, y: 0.4, zoom: 1 },
                  },
                },
              },
            ]
          : []
      }
    />
  );
}

async function Filters({ searchParams }: { searchParams: Promise<{ plus?: string }> }) {
  const { plus } = await searchParams;
  return <SampleFilters plus={plus === "1"} />;
}

async function Lowered({ searchParams }: { searchParams: Promise<{ lowered?: string }> }) {
  const { lowered } = await searchParams;
  return <DealbreakerNote count={Number(lowered ?? 0) || 0} />;
}

async function Plus({ searchParams }: { searchParams: Promise<{ plus?: string }> }) {
  const { plus } = await searchParams;
  if (plus !== "1") return null;
  return <SamplePlusBar />;
}

async function Night({ searchParams }: { searchParams: Promise<{ night?: string }> }) {
  const { night } = await searchParams;
  if (night === undefined) return null;
  const n = Number(night);
  return <DateNight initial={Number.isFinite(n) && n > 0 ? n : null} />;
}

/** `?waiting=abuja`: a member whose city hasn't opened yet (`?waiting=elsewhere&typed=port-harcourt`: someone
 *  on the "Somewhere else" list whose typed city is now on Amor). */
async function Body({
  searchParams,
  children,
}: {
  searchParams: Promise<{ waiting?: string; typed?: string; ticket?: string }>;
  children: React.ReactNode;
}) {
  const { waiting, typed, ticket } = await searchParams;
  if (waiting === undefined) return <>{children}</>;
  const city = isCityId(waiting) ? waiting : null;
  return (
    <Waiting
      status={{
        cityId: city ?? "elsewhere",
        cityName: city ? CITY_NAMES[city] : "Elsewhere",
        open: false,
        waiting: city ? 214 : null,
        suggestedCity: isCityId(typed) ? typed : null,
      }}
      tickets={
        ticket === "1"
          ? [
              {
                mixerId: "00000000-0000-0000-0000-00000000cc01",
                mixerName: "December Mixer",
                startsAt: "2026-12-19T17:00:00Z",
              },
            ]
          : []
      }
    />
  );
}

export default function DiscoverPreviewPage({ searchParams }: PageProps<"/app/discover/sample">) {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch overflow-x-clip lg:self-center">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-heading-l text-ink lg:text-display-l">Discover</h1>
        <Suspense>
          <Filters searchParams={searchParams} />
        </Suspense>
      </div>
      <Suspense>
        <Body searchParams={searchParams}>
          <Suspense>
            <Night searchParams={searchParams} />
          </Suspense>
          <Suspense>
            <Plus searchParams={searchParams} />
          </Suspense>
          <Nudge values type />
          <Suspense>
            <Lowered searchParams={searchParams} />
          </Suspense>
          <Suspense>
            <Deck searchParams={searchParams} />
          </Suspense>
        </Body>
      </Suspense>
    </div>
  );
}
