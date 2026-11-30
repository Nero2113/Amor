"use client";

import { useKeptForm } from "@/components/ui/useKeptForm";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { decideAppeal } from "@/lib/moderation/actions";
import type { AppealItem, ModState } from "@/lib/moderation/types";

const M = app.moderation;

function Appeal({
  a,
  decide,
}: {
  a: AppealItem;
  decide: (p: ModState, f: FormData) => Promise<ModState>;
}) {
  const [state, onSubmit, pending] = useKeptForm(decide, {} as ModState);
  return (
    <li className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_2px_6px_rgba(46,10,20,0.1)]">
      <h2 className="text-heading-s text-ink">{M.appealBy.replace("{name}", a.memberName)}</h2>
      <p className="text-body-s text-ink-muted">{M.bannedFor.replace("{reason}", a.banReason)}</p>
      <blockquote className="border-l-4 border-line pl-3 text-body-m whitespace-pre-wrap text-ink">
        {a.body}
      </blockquote>
      {a.mine ? (
        <p className="text-body-s text-ink-muted">{M.yourBan}</p>
      ) : state.done ? (
        <p role="status" className="text-body-m text-ink">
          {M.decided}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <input type="hidden" name="appeal" value={a.appealId} />
          <label className="flex flex-col gap-1.5">
            <span className="text-label-m text-ink">{M.whyLabel}</span>
            <textarea
              name="reason"
              rows={2}
              maxLength={1000}
              className="rounded-md border border-line bg-app px-3 py-2 text-body-m text-ink"
            />
          </label>
          {state.error && (
            <p role="alert" className="text-body-s text-danger">
              {state.error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" name="decision" value="lifted" disabled={pending}>
              {M.lift}
            </Button>
            <Button
              type="submit"
              name="decision"
              value="upheld"
              variant="secondary"
              disabled={pending}
            >
              {M.uphold}
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}

/** Open appeals; the moderator who made a ban can't decide its appeal. */
export function AppealsList({
  appeals,
  decide = decideAppeal,
}: {
  appeals: AppealItem[];
  decide?: (p: ModState, f: FormData) => Promise<ModState>;
}) {
  if (!appeals.length) return <p className="text-body-m text-ink-muted">{M.noAppeals}</p>;
  return (
    <ul aria-label={M.appeals} className="flex flex-col gap-4">
      {appeals.map((a) => (
        <Appeal key={a.appealId} a={a} decide={decide} />
      ))}
    </ul>
  );
}
