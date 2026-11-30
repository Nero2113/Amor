"use client";

import { useKeptForm } from "@/components/ui/useKeptForm";
import { useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { blockAction, reportAction } from "@/lib/safety/actions";
import { REASONS, type ReportState } from "@/lib/safety/reasons";

const S = app.safety;
const fill = (s: string, name: string) => s.replace("{name}", name);

export type SafetyActions = {
  report: (prev: ReportState, form: FormData) => Promise<ReportState>;
  block: (id: string) => Promise<{ ok: boolean }>;
};
const SERVER: SafetyActions = { report: reportAction, block: blockAction };

/**
 * "Report or block", one tap from a chat or a profile. Reporting asks what's wrong (and blocks
 * too, unless unticked); blocking asks once to confirm. Both are free and nobody is told.
 */
export function SafetyButton({
  person,
  onBlocked,
  actions = SERVER,
  className,
}: {
  person: { id: string; name: string };
  /** After a block (the person should vanish from wherever this was). */
  onBlocked?: () => void;
  actions?: SafetyActions;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "report" | "block" | "blocked">("menu");
  const [note, setNote] = useState("");
  const [blockError, setBlockError] = useState<string>();
  const [state, onSubmit, pending] = useKeptForm(actions.report, {} as ReportState);
  const close = () => {
    setOpen(false);
    if (mode === "blocked" || state.blocked) onBlocked?.();
    setMode("menu");
  };
  const done = !!state.sent;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "text-label-s text-ink-muted underline decoration-dashed underline-offset-4 hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
        }
      >
        {S.menu}
      </button>
      <Sheet open={open} onClose={close} label={fill(S.reportTitle, person.name)}>
        <div className="flex flex-col gap-4 overflow-y-auto px-5 pt-14 pb-6">
          {mode === "menu" && !done && (
            <>
              <h2 className="text-heading-m text-ink">{S.menu}</h2>
              <Button type="button" variant="secondary" onClick={() => setMode("report")}>
                {fill(S.reportTitle, person.name)}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMode("block")}>
                {fill(S.block, person.name)}
              </Button>
              <p className="text-body-s text-ink-muted">{S.dangerNow}</p>
            </>
          )}
          {mode === "report" && !done && (
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <input type="hidden" name="target" value={person.id} />
              <h2 className="text-heading-m text-ink">{fill(S.reportTitle, person.name)}</h2>
              <p className="text-body-s text-ink-muted">{fill(S.reportLead, person.name)}</p>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-label-m text-ink">{S.reasonLabel}</legend>
                {REASONS.map((r) => (
                  <label
                    key={r}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-line bg-surface px-3 has-checked:border-2 has-checked:border-focus"
                  >
                    <input
                      type="radio"
                      name="reason"
                      value={r}
                      className="size-5 accent-[#6B1D2F]"
                    />
                    <span className="text-body-m text-ink">{S.reasons[r]}</span>
                  </label>
                ))}
              </fieldset>
              <label className="flex flex-col gap-1.5">
                <span className="text-label-m text-ink">{S.noteLabel}</span>
                <textarea
                  name="note"
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="rounded-md border border-line bg-app px-3 py-2 text-body-m text-ink outline-none focus-visible:border-2 focus-visible:border-focus"
                />
                <span className="text-label-s text-ink-muted">
                  {S.noteCount.replace("{n}", String(note.length))}
                </span>
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  name="alsoBlock"
                  defaultChecked
                  className="size-5 accent-[#6B1D2F]"
                />
                <span className="text-body-m text-ink">{fill(S.alsoBlock, person.name)}</span>
              </label>
              {state.error && (
                <p role="alert" className="text-body-s text-danger">
                  {state.error}
                </p>
              )}
              <Button type="submit" disabled={pending}>
                {S.send}
              </Button>
            </form>
          )}
          {done && (
            <p role="status" className="text-body-m text-ink">
              {state.sent === "urgent" ? S.sentUrgent : S.sent}
              {state.blocked ? ` ${fill(S.blocked, person.name)}` : ""}
            </p>
          )}
          {mode === "block" && (
            <>
              <h2 className="text-heading-m text-ink">{fill(S.block, person.name)}</h2>
              <p className="text-body-m text-ink">{fill(S.blockConfirm, person.name)}</p>
              {blockError && (
                <p role="alert" className="text-body-s text-danger">
                  {blockError}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  onClick={async () => {
                    const r = await actions.block(person.id).catch(() => ({ ok: false }));
                    if (r.ok) setMode("blocked");
                    else setBlockError(S.failed);
                  }}
                >
                  {S.blockYes}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setMode("menu")}>
                  {S.cancel}
                </Button>
              </div>
            </>
          )}
          {mode === "blocked" && (
            <p role="status" className="text-body-m text-ink">
              {fill(S.blocked, person.name)}
            </p>
          )}
        </div>
      </Sheet>
    </>
  );
}
