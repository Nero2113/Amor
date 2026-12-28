"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SafetyButton, type SafetyActions } from "@/components/safety/SafetyButton";
import { PayRequestCard } from "@/components/payments/PayForMe";
import type { ChatPayRequest } from "@/lib/payments/pay-for-me-core";
import { cancelPayRequestAction, reportPayRequestAction } from "@/lib/payments/pay-for-me";
import { blockAction } from "@/lib/safety/actions";
import type { ReportState } from "@/lib/safety/reasons";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import app from "@/content/app.json";
import {
  chatExtras,
  finishChatVideo,
  hideMessage,
  markChat,
  extendMatch,
  newerThan,
  reactTo,
  sendPhoto,
  sendText,
  sendVoice,
  startChatVideo,
  unsendMessage,
} from "@/lib/chats/actions";
import type { Reaction, Ticks } from "@/lib/chats/data";
import { isQuiet } from "@/lib/chats/games";
import { groupByDay, preview, tickFor } from "@/lib/chats/thread";
import { viewingChat } from "@/lib/push/actions";
import { createBrowserClient } from "@/lib/supabase/browser";
import type { ChatActions, ChatMessage, ChatPerson, PromptQuote } from "@/lib/chats/types";
import { BackButton } from "@/components/ui/BackButton";
import { AttachSheet } from "./AttachSheet";
import { Avatar } from "./Avatar";
import { Composer } from "./Composer";
import { DateNote, MessageBubble } from "./MessageBubble";
import { MessageMenu } from "./MessageMenu";
import { Openers } from "./Openers";
import { useHiddenSuggestions } from "./useHiddenSuggestions";
import { NightCard } from "./NightCard";
import { QuietCard } from "./QuietCard";
import { DateBar } from "@/components/dates/DateBar";
import { DateCard } from "@/components/dates/DateCard";
import { PlanSheet } from "@/components/dates/PlanSheet";
import { PhotoViewer } from "@/components/photos/PhotoViewer";
import { PromptNote, PromptsSheet } from "./PromptsSheet";
import { MatchClock } from "./MatchClock";
import {
  cancelDateAction,
  flagSpotAction,
  pickTimeAction,
  proposeDateAction,
  refreshDateAction,
  suggestSpotsAction,
} from "@/lib/dates/actions";
import { isDateNight, nightTheme } from "@/lib/dates/night";
import type { DateActions, DatePlan } from "@/lib/dates/types";
import { useLiveMessages } from "./useLiveMessages";
import { VoiceNote } from "./VoiceNote";
import { VoiceNoteRecorder } from "./VoiceNoteRecorder";

const C = app.chats;
const SERVER: ChatActions = {
  sendText,
  newerThan,
  sendVoice,
  sendPhoto,
  startVideo: startChatVideo,
  finishVideo: finishChatVideo,
  react: reactTo,
  hide: hideMessage,
  unsend: unsendMessage,
  mark: markChat,
  extras: chatExtras,
  extend: extendMatch,
};
const DATES: DateActions = {
  suggest: suggestSpotsAction,
  propose: proposeDateAction,
  pick: pickTimeAction,
  cancel: cancelDateAction,
  refresh: refreshDateAction,
  flag: flagSpotAction,
};
const HOUR = 60 * 60 * 1000;

/** What Pay for me cards in a chat save through. */
export type PayCardActions = {
  cancel: (id: string) => Promise<{ error?: string }>;
  report: (id: string, prev: ReportState, form: FormData) => Promise<ReportState>;
};
const PAY: PayCardActions = { cancel: cancelPayRequestAction, report: reportPayRequestAction };

/**
 * Design: a chat, WhatsApp-style. One header (back, their photo and name, "typing…", Plan a
 * date, report or block), a slim bar for the current date, the conversation with day separators,
 * and the message box always at the bottom. New messages, deletes, reactions, ticks and date
 * steps arrive live; what you send shows at once.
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
  apart = false,
  openPlan = false,
  initialExtras,
  prompts = [],
  startWithPrompts = false,
  clock,
  payRequests: initialPayRequests = [],
  payActions = PAY,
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
  /** The current date plan (its card sits in the conversation; a slim bar sits on top). */
  plan?: DatePlan | null;
  /** What dates save through (design previews pass stand-ins). */
  dateActions?: DateActions;
  /** Either person can't stand late nights: daytime times first. */
  daytimeFirst?: boolean;
  /** The two live in different cities: no Plan a Date, a short note instead. */
  apart?: boolean;
  /** Opened from the Dates tab's "Plan a date with…": the plan sheet starts open. */
  openPlan?: boolean;
  /** Reactions and ticks known when the page was made. */
  initialExtras?: { reactions: Reaction[]; theirs: Ticks };
  /** Their prompts, to reply to one in the chat. */
  prompts?: PromptQuote[];
  /** Just matched: open their prompts at once (if nobody has written yet). */
  startWithPrompts?: boolean;
  /** A new match's 72-hour clock (until someone writes); Amor Plus can add 24 hours once. */
  clock?: { expiresAt: string; extended: boolean; plus: boolean };
  /** Pay for me requests sent in this chat (a card each, after the messages). */
  payRequests?: ChatPayRequest[];
  payActions?: PayCardActions;
}) {
  const router = useRouter();
  const [payRequests, setPayRequests] = useState(initialPayRequests);
  const [messages, setMessages] = useState(initial);
  const [reactions, setReactions] = useState<Reaction[]>(initialExtras?.reactions ?? []);
  const [theirs, setTheirs] = useState<Ticks>(
    initialExtras?.theirs ?? { deliveredUpTo: null, readUpTo: null },
  );
  const [error, setError] = useState<string>();
  const [draft, setDraft] = useState(initialDraft);
  const [suggestionsHidden, hideSuggestions] = useHiddenSuggestions(matchId);
  const [recording, setRecording] = useState(false);
  const [replyTo, setReplyToMessage] = useState<ChatMessage | null>(null);
  const [replyPrompt, setReplyPromptState] = useState<PromptQuote | null>(null);
  const [showPrompts, setShowPrompts] = useState(
    startWithPrompts && initial.length === 0 && prompts.length > 0,
  );
  // A reply is to one message or to one of their prompts, never both.
  const setReplyTo = (m: ChatMessage | null) => {
    setReplyToMessage(m);
    if (m) setReplyPromptState(null);
  };
  const replyToPrompt = (p: PromptQuote | null) => {
    setReplyPromptState(p);
    setShowPrompts(false);
    if (p) {
      setReplyToMessage(null);
      requestAnimationFrame(() => document.getElementById("chat-message")?.focus());
    }
  };
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [attach, setAttachFile] = useState<File | null>(null);
  const [attachUrl, setAttachUrl] = useState<string>();
  // The preview link is made when a file is picked and let go when the sheet closes.
  const setAttach = (file: File | null) => {
    if (attachUrl) URL.revokeObjectURL(attachUrl);
    setAttachUrl(file ? URL.createObjectURL(file) : undefined);
    setAttachFile(file);
  };
  const [sendingMedia, setSendingMedia] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [plan, setPlan] = useState<DatePlan | null>(initialPlan);
  const [planning, setPlanning] = useState(openPlan && !apart && !initialPlan && !person.deleted);
  const [dateBusy, setDateBusy] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const name = person.deleted ? C.deleted : person.name;
  // Friday 7–11pm: chats that have started get the week's themed game instead of the quiet one.
  const night = !!now && !person.deleted && isDateNight(new Date(now)) && messages.length > 0;
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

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

  const refreshExtras = useCallback(() => {
    if (!actions.extras) return;
    void actions
      .extras(matchId)
      .then((x) => {
        setReactions(x.reactions);
        setTheirs(x.theirs);
      })
      .catch(() => {});
  }, [actions, matchId]);

  // "I have this chat open": new messages here don't buzz this phone, and they count as read.
  useEffect(() => {
    if (!live) return;
    const say = () => {
      if (document.visibilityState !== "visible") return;
      void viewingChat(matchId).catch(() => {});
      void actions.mark?.(matchId, true).catch(() => {});
    };
    say();
    const t = setInterval(say, 30_000);
    document.addEventListener("visibilitychange", say);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", say);
      void viewingChat(null).catch(() => {});
    };
  }, [matchId, live, actions]);

  const { typing, sendTyping, stoppedTyping } = useLiveMessages({
    matchId,
    enabled: live,
    after: () => newest.current,
    fetchNewer: actions.newerThan,
    onNew: (more) => {
      add(more);
      if (more.some((m) => !m.mine)) {
        stoppedTyping();
        if (document.visibilityState === "visible")
          void actions.mark?.(matchId, true).catch(() => {});
      }
      // A date step: the bar and card follow at once, on both phones.
      if (more.some((m) => m.kind === "date") && dateActions.refresh)
        void dateActions
          .refresh(matchId)
          .then((r) => setPlan(r.plan ?? null))
          .catch(() => {});
    },
    onDeleted: (id) =>
      setMessages((list) =>
        list.map((m) =>
          m.id === id
            ? { id: m.id, mine: m.mine, kind: m.kind, deleted: true, flags: [], at: m.at }
            : m,
        ),
      ),
    onExtras: refreshExtras,
  });

  const send = async (text: string) => {
    setError(undefined);
    try {
      const r = await actions.sendText(matchId, text, replyTo?.id, replyPrompt ?? undefined);
      if (r.message) {
        add([r.message]);
        setReplyTo(null);
        setReplyPromptState(null);
      } else setError(r.error ?? C.sendFailed);
      return !!r.message;
    } catch {
      setError(C.sendFailed);
      return false;
    }
  };

  const sendAttachment = async (caption: string) => {
    if (!attach) return;
    setSendingMedia(true);
    setError(undefined);
    try {
      let r: { message?: ChatMessage; error?: string } = { error: C.photoFailed };
      if (attach.type.startsWith("video/") || /\.(mp4|mov)$/i.test(attach.name)) {
        if (actions.startVideo && actions.finishVideo) {
          const start = await actions.startVideo(matchId, attach.size);
          if (start.error || !start.path || !start.token)
            r = { error: start.error ?? C.videoFailed };
          else {
            const up = await createBrowserClient()
              .storage.from("chat-media")
              .uploadToSignedUrl(start.path, start.token, attach, {
                contentType: attach.type || "video/mp4",
              });
            r = up.error
              ? { error: C.videoFailed }
              : await actions.finishVideo(matchId, start.path, caption, replyTo?.id);
          }
        }
      } else if (actions.sendPhoto) {
        const form = new FormData();
        form.set("match", matchId);
        form.set("photo", attach);
        form.set("caption", caption);
        if (replyTo) form.set("replyTo", replyTo.id);
        r = await actions.sendPhoto(form);
      }
      if (r.message) {
        add([r.message]);
        setReplyTo(null);
        setAttach(null);
      } else setError(r.error);
    } catch {
      setError(C.photoFailed);
    }
    setSendingMedia(false);
  };

  const react = async (m: ChatMessage, emoji: string | null) => {
    setMenuFor(null);
    // Show it at once; the database has the last word.
    setReactions((list) => [
      ...list.filter((r) => !(r.messageId === m.id && r.mine)),
      ...(emoji ? [{ messageId: m.id, emoji, mine: true }] : []),
    ]);
    const r = await actions.react?.(m.id, emoji).catch(() => ({ error: C.reactFailed }));
    if (r?.error) {
      setError(r.error);
      refreshExtras();
    }
  };
  const remove = async (m: ChatMessage, everyone: boolean) => {
    setMenuFor(null);
    const r = await (everyone ? actions.unsend?.(m.id) : actions.hide?.(m.id))?.catch(() => ({
      error: C.deleteFailed,
    }));
    if (r?.error) return setError(r.error);
    setMessages((list) =>
      everyone
        ? list.map((x) =>
            x.id === m.id
              ? { id: x.id, mine: x.mine, kind: x.kind, deleted: true, flags: [], at: x.at }
              : x,
          )
        : list.filter((x) => x.id !== m.id),
    );
  };

  const reactionsOf = (id: string) => {
    const mineR = reactions.find((r) => r.messageId === id && r.mine)?.emoji;
    const counts = new Map<string, { count: number; mine: boolean }>();
    for (const r of reactions.filter((x) => x.messageId === id)) {
      const c = counts.get(r.emoji) ?? { count: 0, mine: false };
      counts.set(r.emoji, { count: c.count + 1, mine: c.mine || r.mine });
    }
    return { mine: mineR, list: [...counts].map(([emoji, v]) => ({ emoji, ...v })) };
  };
  const quoteOf = (id?: string) => {
    if (!id) return null;
    const q = byId.get(id);
    return {
      id,
      name: q ? (q.mine ? C.you : name) : name,
      text: q ? preview(q) : C.original,
    };
  };
  const jumpTo = (id: string) =>
    document.getElementById(`m-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  // The current plan's card sits after its latest date step (or at the end, if none is loaded).
  const planAnchor = plan
    ? [...messages].reverse().find((m) => m.kind === "date" && m.datePlanId === plan.id)?.id
    : undefined;
  const photos = messages.filter((m) => m.kind === "photo" && m.mediaUrl && !m.deleted);
  // The page's time (from the server); previews without one use the latest message's.
  const nowDate = useMemo(
    () => new Date(now ?? messages.at(-1)?.at ?? "2026-01-01T00:00:00Z"),
    [now, messages],
  );
  const canPlan = !!now && !person.deleted && !(apart && !plan) && (!plan || plan.canAct);

  const dateCard = plan && (
    <li id="date-card-current" className="w-full max-w-[34rem] self-center scroll-mt-24">
      <DateCard
        plan={plan}
        busy={dateBusy}
        onPick={(position) => void dateStep(() => dateActions.pick(matchId, plan.id, position))}
        onSuggest={() => setPlanning(true)}
        onCancel={() => void dateStep(() => dateActions.cancel(matchId, plan.id))}
      />
    </li>
  );

  return (
    <div className="flex h-dvh min-h-0 w-full flex-col">
      <header className="relative z-10 flex items-center gap-2 bg-surface px-[max(0.5rem,calc((100%-48rem)/2))] py-1.5 shadow-[0_2px_8px_rgba(46,10,20,0.08)] [view-transition-class:chrome] [view-transition-name:amor-app-header]">
        <BackButton fallback="/chats" label={C.back}>
          <span aria-hidden="true">‹</span>
        </BackButton>
        <Avatar photo={person.photo} className="size-10 border-2" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate text-heading-s text-ink">
            {person.id && !person.deleted ? (
              <Link
                href={`/people/${person.id}`}
                className="hover:underline focus-visible:outline-3 focus-visible:outline-focus"
              >
                {name}
              </Link>
            ) : (
              name
            )}
          </h1>
          <p className="truncate text-label-s text-ink-muted" aria-live="polite">
            {typing ? (
              <span className="text-ink-brand">{C.typing}</span>
            ) : apart && !plan && now && !person.deleted ? (
              app.dates.differentCities
            ) : (
              ""
            )}
          </p>
        </div>
        {canPlan && (
          <button
            type="button"
            onClick={() =>
              plan
                ? document
                    .getElementById("date-card-current")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" })
                : setPlanning(true)
            }
            aria-label={app.dates.planButton}
            disabled={plan?.status === "set"}
            className="grid min-h-11 min-w-11 place-items-center rounded-full text-heading-s hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-focus disabled:opacity-40"
          >
            <span aria-hidden="true">📅</span>
          </button>
        )}
        {person.id && !person.deleted && (
          <SafetyButton
            person={{ id: person.id, name: person.name }}
            actions={safety}
            onBlocked={() => router.push("/chats")}
            className="min-h-11 rounded-full px-2 text-label-s text-ink-muted hover:bg-ink/5 hover:text-ink focus-visible:outline-3 focus-visible:outline-focus"
          />
        )}
      </header>
      {plan && (
        <DateBar
          plan={plan}
          onShow={() =>
            document
              .getElementById("date-card-current")
              ?.scrollIntoView({ behavior: "smooth", block: "center" })
          }
        />
      )}

      <main className="bg-doodle-light flex min-h-0 flex-1 flex-col bg-app">
        {night && now && (
          <div className="px-3 pt-3 lg:px-16">
            <NightCard
              matchId={matchId}
              day={lagosDay(now)}
              theme={nightTheme(new Date(now))}
              onPick={setDraft}
            />
          </div>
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
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus lg:px-16"
        >
          <ol className="mx-auto flex w-full max-w-[48rem] flex-col gap-2.5">
            {groupByDay(messages, nowDate).map((g) => (
              <DayGroup key={g.label} label={g.label}>
                {g.messages.map((m) => {
                  if (m.kind === "date")
                    return m.id === planAnchor ? (
                      <DateWithCard key={m.id} message={m} card={dateCard} />
                    ) : (
                      <DateNote key={m.id} message={m} />
                    );
                  const r = reactionsOf(m.id);
                  return (
                    <MessageBubble
                      key={m.id}
                      message={m}
                      voice={
                        renderVoice?.(m) ?? (
                          <VoiceNote src={m.voiceUrl} seconds={m.seconds ?? 0} mine={m.mine} />
                        )
                      }
                      quote={quoteOf(m.replyTo)}
                      promptLabel={
                        m.mine
                          ? app.chats.prompts.theirs.replace("{name}", name)
                          : app.chats.prompts.yours
                      }
                      tick={tickFor(m, theirs)}
                      reactions={r.list}
                      onOptions={person.deleted ? undefined : () => setMenuFor(m.id)}
                      onSwipeReply={() => setReplyTo(m)}
                      onOpenMedia={() => setViewing(photos.findIndex((p) => p.id === m.id))}
                      onQuote={jumpTo}
                      menu={
                        menuFor === m.id && (
                          <MessageMenu
                            mine={m.mine}
                            canUnsend={m.mine && nowDate.getTime() - Date.parse(m.at) < HOUR}
                            current={r.mine}
                            onReact={(e) => void react(m, e)}
                            onReply={() => {
                              setReplyTo(m);
                              setMenuFor(null);
                              document.getElementById("chat-message")?.focus();
                            }}
                            onDeleteMe={() => void remove(m, false)}
                            onDeleteEveryone={() => void remove(m, true)}
                            onClose={() => setMenuFor(null)}
                          />
                        )
                      }
                    />
                  );
                })}
              </DayGroup>
            ))}
            {plan && !planAnchor && dateCard}
            {payRequests.map((r) => (
              <li key={r.id} className="w-full max-w-[34rem] self-center">
                <PayRequestCard
                  request={r}
                  personId={person.deleted ? null : person.id}
                  onCancel={async () => {
                    setError(undefined);
                    const res = await payActions.cancel(r.id).catch(() => ({
                      error: app.payForMe.errors.failed,
                    }));
                    if (res.error) setError(res.error);
                    else setPayRequests((all) => all.filter((x) => x.id !== r.id));
                  }}
                  reportActions={{
                    report: (prev, form) => payActions.report(r.id, prev, form),
                    block: safety?.block ?? blockAction,
                  }}
                  onBlocked={() => router.push("/chats")}
                />
              </li>
            ))}
            <li ref={end} aria-hidden="true" />
          </ol>
        </div>
        {messages.length === 0 && !person.deleted && clock && (
          <MatchClock
            expiresAt={clock.expiresAt}
            now={nowDate}
            extended={clock.extended}
            plus={clock.plus}
            onExtend={actions.extend ? () => actions.extend!(matchId) : undefined}
          />
        )}
        {messages.length === 0 &&
          !person.deleted &&
          !suggestionsHidden &&
          (prompts.length > 0 || ideas.length > 0) && (
            <div className="flex justify-end px-4 lg:px-16">
              <button
                type="button"
                onClick={hideSuggestions}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-label-m text-ink-muted hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <span aria-hidden="true">✕</span>
                {app.chats.suggestions.hide}
              </button>
            </div>
          )}
        {messages.length === 0 && !person.deleted && !suggestionsHidden && prompts.length > 0 && (
          <div className="flex flex-col gap-2 px-4 pb-3 lg:px-16">
            <p className="text-label-s text-ink-muted">
              {app.chats.prompts.start.replace("{name}", name)}
            </p>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {prompts.map((p, i) => (
                <div key={p.question} className="w-64 shrink-0">
                  <PromptNote prompt={p} tilt={i} onReply={() => replyToPrompt(p)} />
                </div>
              ))}
            </div>
          </div>
        )}
        {messages.length === 0 && !person.deleted && !suggestionsHidden && (
          <Openers ideas={ideas} onPick={setDraft} />
        )}
        {now &&
          !night &&
          !person.deleted &&
          isQuiet(messages.at(-1)?.at ?? null, new Date(now)) && (
            <QuietCard matchId={matchId} day={lagosDay(now)} onPick={setDraft} />
          )}
        {error && (
          <p role="alert" className="px-4 pb-2 text-body-s text-danger">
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
            replying={
              replyPrompt
                ? {
                    name: app.chats.prompts.theirs.replace("{name}", name),
                    text: replyPrompt.question,
                  }
                : replyTo
                  ? { name: replyTo.mine ? C.you : name, text: preview(replyTo) }
                  : null
            }
            onCancelReply={() => {
              setReplyTo(null);
              setReplyPromptState(null);
            }}
            onPrompts={prompts.length ? () => setShowPrompts(true) : undefined}
            promptsLabel={app.chats.prompts.open.replace("{name}", name)}
            onAttach={actions.sendPhoto || actions.startVideo ? setAttach : undefined}
            onTyping={live ? sendTyping : undefined}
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
      </main>
      <PromptsSheet
        open={showPrompts}
        name={name}
        prompts={prompts}
        onPick={(p) => replyToPrompt(p)}
        onClose={() => setShowPrompts(false)}
      />
      <AttachSheet
        key={attach ? `${attach.name}-${attach.lastModified}` : "none"}
        file={attach}
        url={attachUrl}
        busy={sendingMedia}
        onSend={(caption) => void sendAttachment(caption)}
        onClose={() => setAttach(null)}
      />
      <PhotoViewer
        photos={photos.map((p) => ({ src: p.mediaUrl!, alt: p.body ?? C.photo }))}
        index={viewing !== null && viewing >= 0 ? viewing : null}
        onIndex={setViewing}
        onClose={() => setViewing(null)}
      />
    </div>
  );
}

/** "Today", "Yesterday"…: a pill between days, then that day's messages. */
function DayGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <li className="sticky top-1 z-[5] self-center">
        <span
          role="separator"
          aria-label={label}
          className="block rounded-full bg-surface/95 px-3 py-1 text-label-s text-ink-muted shadow-[0_1px_4px_rgba(46,10,20,0.12)]"
        >
          {label}
        </span>
      </li>
      {children}
    </>
  );
}

function DateWithCard({ message, card }: { message: ChatMessage; card: ReactNode }) {
  return (
    <>
      <DateNote message={message} />
      {card}
    </>
  );
}

/** YYYY-MM-DD in Lagos. */
function lagosDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(iso));
}
