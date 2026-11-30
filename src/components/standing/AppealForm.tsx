"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { appealBan } from "@/lib/moderation/actions";

const S = app.standing;

/** The one written appeal a banned member can send. */
export function AppealForm() {
  const [state, action, pending] = useActionState(appealBan, {});
  if (state.done)
    return (
      <p role="status" className="text-body-m text-ink">
        {S.appealSent}
      </p>
    );
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-label-m text-ink">{S.appealLabel}</span>
        <textarea
          name="body"
          rows={5}
          minLength={20}
          maxLength={2000}
          required
          className="rounded-md border border-line bg-app px-3 py-2 text-body-m text-ink"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-body-s text-danger">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {S.appealSend}
      </Button>
    </form>
  );
}
