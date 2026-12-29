"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { OwnTasteRow } from "@/lib/tastes/review";

const R = app.moderation.tastes;

/** Staff: members' own loves and can't-stands, most picked first. Add to the main list, or hide. */
export function OwnTastes({
  initial,
  review,
}: {
  initial: OwnTasteRow[];
  review: (id: string, decision: "add" | "hide") => Promise<{ ok: boolean }>;
}) {
  const [rows, setRows] = useState(initial);
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function decide(id: string, decision: "add" | "hide") {
    setBusy(true);
    const r = await review(id, decision);
    setBusy(false);
    setNote(r.ok ? (decision === "add" ? R.added : R.hidden) : R.failed);
    if (r.ok) setRows((all) => all.filter((x) => x.id !== id));
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-heading-l text-ink">{R.title}</h1>
      <p className="max-w-[48rem] text-body-m text-ink-muted">{R.body}</p>
      <p role="status" className="text-label-m text-ink-brand">
        {note}
      </p>
      {rows.length === 0 ? (
        <p className="text-body-m text-ink-muted">{R.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((t) => (
            <li
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface px-4 py-3"
            >
              <span className="text-label-m text-ink">
                <span aria-hidden="true">{t.emoji}</span> {t.label}
                <span className="ml-2 text-body-s text-ink-muted">
                  · {t.uses === 1 ? R.uses.one : R.uses.many.replace("{n}", String(t.uses))}
                </span>
              </span>
              <span className="flex gap-3">
                <Button disabled={busy} onClick={() => decide(t.id, "add")}>
                  {R.add}
                </Button>
                <Button variant="secondary" disabled={busy} onClick={() => decide(t.id, "hide")}>
                  {R.hide}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
