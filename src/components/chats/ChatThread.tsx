"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SafetyButton, type SafetyActions } from "@/components/safety/SafetyButton";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import app from "@/content/app.json";
import { newerThan, sendText, sendVoice } from "@/lib/chats/actions";
import { isQuiet } from "@/lib/chats/games";
import { viewingChat } from "@/lib/push/actions";
import type { ChatActions, ChatMessage, ChatPerson } from "@/lib/chats/types";
import { Avatar } from "./Avatar";
import { Composer } from "./Composer";
import { MessageBubble } from "./MessageBubble";
import { Openers } from "./Openers";
import { NightCard } from "./NightCard";
import { QuietCard } from "./QuietCard";
import { DateCard } from "@/components/dates/DateCard";
import { PlanSheet } from "@/components/dates/PlanSheet";
import { Button } from "@/components/ui/Button";
import {
  cancelDateAction,
  flagSpotAction,
  pickTimeAction,
  proposeDateAction,
  suggestSpotsAction,
} from "@/lib/dates/actions";
import { isDateNight, nightTheme } from "@/lib/dates/night";
import type { DateActions, DatePlan } from "@/lib/dates/types";
import type { MapArea } from "@/components/dates/SpotMap";
import { useLiveMessages } from "./useLiveMessages";
import { VoiceNote } from "./VoiceNote";
import { VoiceNoteRecorder } from "./VoiceNoteRecorder";

const C = app.chats;
const SERVER: ChatActions = { sendText, newerThan, sendVoice };
const DATES: DateActions = {
  suggest: suggestSpotsAction,
  propose: proposeDateAction,
  pick: pickTimeAction,
  cancel: cancelDateAction,
  flag: flagSpotAction,
};

/**
 * Design: a chat (scrapbook). The other person's polaroid and name on top, the messages as
 * bubbles, the message box at the bottom. New messages arrive live; what you send shows at once.
 */
export function ChatThread({
  matchId,
  person,
  initial,
  actions = SERVER,
  live = true,
  renderVoice,
  extra,
  draft: initialDraft = "",
  ideas = [],
  safety,
  now,
  plan: initialPlan = null,
  dateActions = DATES,
  daytimeFirst,
  areas,
  apart = false,
  openPlan = false,
}: {
  matchId: string;
  person: ChatPerson;
  initial: ChatMessage[];
  actions?: ChatActions;
  /** Off in design previews (no live connection, no checking). */
  live?: boolean;
  renderVoice?: (m: ChatMessage) => ReactNode;
  /** Shown in the message row before the text box (voice recorder). */
  extra?: (add: (m: ChatMessage) => void) => ReactNode;
  draft?: string;
  /** Suggested openers, shown while the chat is empty. */
  ideas?: string[];
  /** Report / block (previews pass stand-ins). */
  safety?: SafetyActions;
  /** When the page was made (from the server): a chat quiet for 24 hours offers a game card. */
  now?: string;
  /** The date plan pinned at the top of the chat. */
  plan?: DatePlan | null;
  /** What dates save through (design previews pass stand-ins). */
  dateActions?: DateActions;
  /** Either person can't stand late nights: daytime times first. */
  daytimeFirst?: boolean;
  /** Both people's neighbourhoods, for the plan sheet's map. */
  areas?: MapArea[];
  /** The two live in different cities: no Plan a Date, a short note instead. */
  apart?: boolean;
  /** Opened from the Dates tab's "Plan a date with…": the plan sheet starts open. */
  openPlan?: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [error, setError] = useState<string>();
  const [draft, setDraft] = useState(initialDraft);
  const [recording, setRecording] = useState(false);
  const [plan, setPlan] = useState<DatePlan | null>(initialPlan);
  const [planning, setPlanning] = useState(openPlan && !apart && !initialPlan && !person.deleted);
  const [dateBusy, setDateBusy] = useState(false);
  const dateStep = async (run: () => Promise<{ plan?: DatePlan | null; error?: string }>) => {
    setDateBusy(true);
    setError(undefined);
    try {
      const r = await run();
      if (r.error) setError(r.error);
      else setPlan(r.plan ?? null);
    } catch {
      setError(app.dates.sendFailed);
    }
    setDateBusy(false);
  };
  const end = useRef<HTMLLIElement>(null);
  const name = person.deleted ? C.deleted : person.name;
  // Friday 7–11pm: chats that have started get the week's themed game instead of the quiet one.
  const night = !!now && !person.deleted && isDateNight(new Date(now)) && messages.length > 0;

  const add = useCallback((more: ChatMessage[]) => {
    setMessages((list) => {
      const seen = new Set(list.map((m) => m.id));
      const fresh = more.filter((m) => !seen.has(m.id));
      return fresh.length ? [...list, ...fresh].sort((a, b) => a.at.localeCompare(b.at)) : list;
    });
  }, []);
  const newest = useRef(initial.at(-1)?.at ?? new Date(0).toISOString());
  useEffect(() => {
    newest.current = messages.at(-1)?.at ?? newest.current;
    end.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  // "I have this chat open", so new messages here don't also buzz this member's phone.
  useEffect(() => {
    if (!live) return;
    const say = () =>
      document.visibilityState === "visible" && void viewingChat(matchId).catch(() => {});
    say();
    const t = setInterval(say, 30_000);
    document.addEventListener("visibilitychange", say);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", say);
      void viewingChat(null).catch(() => {});
    };
  }, [matchId, live]);

  useLiveMessages({
    matchId,
    enabled: live,
    after: () => newest.current,
    fetchNewer: actions.newerThan,
    onNew: add,
  });

  const send = async (text: string) => {
    setError(undefined);
    try {
      const r = await actions.sendText(matchId, text);
      if (r.message) add([r.message]);
      else setError(r.error ?? C.sendFailed);
      return !!r.message;
    } catch {
      setError(C.sendFailed);
      return false;
    }
  };

  return (
    <div className="flex min-h-0 w-full max-w-[44rem] flex-1 flex-col self-center">
      <div className="flex items-center gap-3 px-1 pb-3">
        <Avatar photo={person.photo} />
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-heading-m text-ink">{name}</h1>
          {person.id && !person.deleted && (
            <SafetyButton
              person={{ id: person.id, name: person.name }}
              actions={safety}
              onBlocked={() => router.push("/chats")}
            />
          )}
          {now && !person.deleted && apart && !plan && (
            <p className="text-label-s text-ink-muted">{app.dates.differentCities}</p>
          )}
          {now && !person.deleted && !(apart && !plan) && (!plan || plan.canAct) && (
            <Button
              type="button"
              variant="gold"
              className="mt-1 w-fit"
              disabled={plan?.status === "set"}
              onClick={() => setPlanning(true)}
            >
              <span aria-hidden="true">📅</span> {app.dates.planButton}
            </Button>
          )}
          {person.id && !person.deleted && (
            <Link
              href={`/people/${person.id}`}
              className="text-label-s text-ink-brand underline decoration-dashed underline-offset-4"
            >
              {C.openProfile.replace("{name}", person.name)}
            </Link>
          )}
        </div>
      </div>
      {plan && (
        <DateCard
          plan={plan}
          busy={dateBusy}
          onPick={(position) => void dateStep(() => dateActions.pick(matchId, plan.id, position))}
          onSuggest={() => setPlanning(true)}
          onCancel={() => void dateStep(() => dateActions.cancel(matchId, plan.id))}
        />
      )}
      {night && now && (
        <NightCard
          matchId={matchId}
          day={lagosDay(now)}
          theme={nightTheme(new Date(now))}
          onPick={setDraft}
        />
      )}
      {now && (
        <PlanSheet
          open={planning}
          onClose={() => setPlanning(false)}
          matchId={matchId}
          name={name}
          now={now}
          actions={dateActions}
          daytimeFirst={daytimeFirst}
          areas={areas}
          onSent={(p) => {
            setPlanning(false);
            setPlan(p);
          }}
        />
      )}
      <div
        role="log"
        // Focusable so the list can be scrolled from a keyboard (axe: scrollable-region-focusable).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        data-live="connecting"
        aria-label={C.log.replace("{name}", name)}
        aria-live="polite"
        className="flex min-h-[40vh] flex-1 flex-col overflow-y-auto px-1 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ol className="flex flex-col gap-2.5">
          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              message={m}
              voice={
                renderVoice?.(m) ?? (
                  <VoiceNote src={m.voiceUrl} seconds={m.seconds ?? 0} mine={m.mine} />
                )
              }
            />
          ))}
          <li ref={end} aria-hidden="true" />
        </ol>
      </div>
      {messages.length === 0 && !person.deleted && <Openers ideas={ideas} onPick={setDraft} />}
      {now && !night && !person.deleted && isQuiet(messages.at(-1)?.at ?? null, new Date(now)) && (
        <QuietCard matchId={matchId} day={lagosDay(now)} onPick={setDraft} />
      )}
      {error && (
        <p role="alert" className="px-2 pb-2 text-body-s text-danger">
          {error}
        </p>
      )}
      {person.deleted ? (
        <p className="border-t border-dashed border-line px-4 py-4 text-center text-body-s text-ink-muted">
          {C.deletedNote}
        </p>
      ) : (
        <Composer
          name={person.name}
          value={draft}
          onChange={setDraft}
          onSend={send}
          textHidden={recording}
          extra={
            extra?.((m) => add([m])) ??
            (actions.sendVoice && (
              <VoiceNoteRecorder
                matchId={matchId}
                send={actions.sendVoice}
                onSent={(m) => {
                  setError(undefined);
                  add([m]);
                }}
                onError={setError}
                onBusy={setRecording}
              />
            ))
          }
        />
      )}
    </div>
  );
}

/** YYYY-MM-DD in Lagos. */
function lagosDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(iso));
}
