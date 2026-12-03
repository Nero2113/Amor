"use client";

import { useKeptForm } from "@/components/ui/useKeptForm";
import { useState } from "react";
import { VoiceNote } from "@/components/chats/VoiceNote";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import { modAct } from "@/lib/moderation/actions";
import type { ModState, ReportDetail } from "@/lib/moderation/types";

const M = app.moderation;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** Design: one report for a moderator: what was reported, the copied chat (money / off-app
 *  flags marked), earlier actions, and the decision form (a reason is always required). */
export function ReportView({
  report,
  act = modAct,
}: {
  report: ReportDetail;
  act?: (prev: ModState, form: FormData) => Promise<ModState>;
}) {
  const [state, onSubmit, pending] = useKeptForm(act, {} as ModState);
  const [choice, setChoice] = useState("warn");
  const name = report.reported?.name ?? app.chats.deleted;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          {report.urgent && (
            <span className="rounded-full bg-[#B42318] px-2 py-0.5 text-label-s text-white">
              {M.urgent}
            </span>
          )}
          <h1 className="text-heading-l text-ink">{name}</h1>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-m">
          <dt className="text-ink-muted">{M.reason}</dt>
          <dd className="text-ink">
            {app.safety.reasons[report.reason as keyof typeof app.safety.reasons] ?? report.reason}
          </dd>
          {report.note && (
            <>
              <dt className="text-ink-muted">{M.note}</dt>
              <dd className="text-ink">{report.note}</dd>
            </>
          )}
        </dl>
        <section aria-labelledby="chat-copy" className="flex flex-col gap-2">
          <h2 id="chat-copy" className="text-heading-s text-ink">
            {M.chat}
          </h2>
          {report.context.length === 0 ? (
            <p className="text-body-s text-ink-muted">{M.noChat}</p>
          ) : (
            <ol className="flex flex-col gap-2 rounded-[4px] bg-surface p-3">
              {report.context.map((c) => (
                <li
                  key={c.position}
                  className={cn(
                    "flex flex-col gap-1 rounded-md px-3 py-2",
                    c.sender === "reported" ? "bg-[#FFD9CC]" : "bg-app",
                  )}
                >
                  <span className="text-label-s text-ink-muted">
                    {c.sender === "reported" ? `${M.reported} (${name})` : M.reporter} ·{" "}
                    {when(c.sentAt)}
                  </span>
                  {c.kind === "voice" ? (
                    <VoiceNote src={c.voiceUrl} seconds={c.seconds ?? 0} mine={false} />
                  ) : (
                    <span className="text-body-m whitespace-pre-wrap text-ink">{c.body}</span>
                  )}
                  {c.flags.length > 0 && (
                    <span className="flex gap-2">
                      {c.flags.map((f) => (
                        <span
                          key={f}
                          data-testid="flag"
                          className="rounded-full bg-[#FFE7B8] px-2 py-0.5 text-label-s text-ink"
                        >
                          {f === "money" ? M.flagMoney : M.flagOffApp}
                        </span>
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
        {report.date && (
          <section aria-labelledby="date-plan" className="flex flex-col gap-1">
            <h2 id="date-plan" className="text-heading-s text-ink">
              {M.datePlan}
            </h2>
            <p className="text-body-m text-ink">
              {(M.dateStatus as Record<string, string>)[report.date.status] ?? report.date.status}:{" "}
              {report.date.spotName}
              {report.date.spotAddress ? `, ${report.date.spotAddress}` : ""}
              {report.date.startsAt ? ` · ${lagosLabel(report.date.startsAt)}` : ""}
            </p>
          </section>
        )}
        <section aria-labelledby="history" className="flex flex-col gap-1">
          <h2 id="history" className="text-heading-s text-ink">
            {M.history}
          </h2>
          {report.history.length === 0 ? (
            <p className="text-body-s text-ink-muted">{M.noHistory}</p>
          ) : (
            <ul className="text-body-s text-ink">
              {report.history.map((h) => (
                <li key={h.at}>
                  {when(h.at)} · {M.actions[h.action as keyof typeof M.actions] ?? h.action}
                  {h.days ? ` (${h.days}d)` : ""}: {h.reason}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section
        aria-labelledby="decide"
        className="flex flex-col gap-4 self-start rounded-[4px] bg-surface p-4 shadow-[0_2px_8px_rgba(46,10,20,0.1)] lg:sticky lg:top-4"
      >
        <h2 id="decide" className="text-heading-s text-ink">
          {M.act}
        </h2>
        {state.done ? (
          <p role="status" className="text-body-m text-ink">
            {M.done}
          </p>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <input type="hidden" name="report" value={report.id} />
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-label-m text-ink">{M.actionLabel}</legend>
              {(Object.keys(M.actions) as (keyof typeof M.actions)[]).map((a) => (
                <label
                  key={a}
                  className="flex min-h-11 items-center gap-3 rounded-md border border-line px-3 has-checked:border-2 has-checked:border-focus"
                >
                  <input
                    type="radio"
                    name="action"
                    value={a}
                    checked={choice === a}
                    onChange={() => setChoice(a)}
                    className="size-5 accent-[#6B1D2F]"
                  />
                  <span className="text-body-m text-ink">{M.actions[a]}</span>
                </label>
              ))}
            </fieldset>
            {choice === "suspend" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-label-m text-ink">{M.days}</span>
                <select
                  name="days"
                  defaultValue="3"
                  className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m text-ink"
                >
                  {[1, 3, 7, 30].map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? M.dayOption : M.daysOption.replace("{n}", String(n))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1.5">
              <span className="text-label-m text-ink">{M.whyLabel}</span>
              <textarea
                name="reason"
                rows={3}
                maxLength={1000}
                className="rounded-md border border-line bg-app px-3 py-2 text-body-m text-ink"
              />
            </label>
            {state.error && (
              <p role="alert" className="text-body-s text-danger">
                {state.error}
              </p>
            )}
            <Button type="submit" disabled={pending}>
              {M.submit}
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
