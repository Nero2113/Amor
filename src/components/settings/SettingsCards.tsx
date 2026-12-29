"use client";

import { useActionState, useState, type ReactNode } from "react";
import { FormError, SubmitButton } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import {
  keepAccount,
  pauseAccount,
  requestDeletion,
  resumeAccount,
  saveNotifications,
  type SettingsState,
} from "@/lib/settings/actions";
import type { NotificationKey, Settings } from "@/lib/settings/data";

const S = app.settings;
const LABELS: Record<NotificationKey, string> = {
  matches: S.notifications.matches,
  messages: S.notifications.messages,
  expiry_warnings: S.notifications.expiry,
  dates: S.notifications.dates,
  date_night: S.notifications.dateNight,
  mixers: S.notifications.mixers,
  plus: S.notifications.plus,
};
const TAPES = ["bg-highlight/80", "bg-accent/50", "bg-[#FFD9CC]"];

/** A taped index card: each settings section is one. */
export function Card({
  title,
  index,
  children,
  tone = "bg-surface",
  id,
}: {
  /** An anchor, so other pages can link straight to this card. */
  id?: string;
  title: string;
  index: number;
  children: ReactNode;
  tone?: string;
}) {
  return (
    <section
      id={id}
      aria-label={title}
      className={cn(
        "relative scroll-mt-24 animate-stick-on rounded-[4px] px-5 pt-6 pb-5 shadow-[0_3px_10px_rgba(46,10,20,0.12)]",
        tone,
        index % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]",
      )}
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute -top-2.5 left-6 h-5 w-14 -rotate-[4deg]",
          TAPES[index % TAPES.length],
        )}
      />
      <h2 className="mb-2 text-heading-s text-ink">{title}</h2>
      {children}
    </section>
  );
}

function ActionButton({
  action,
  children,
  variant = "secondary",
}: {
  action: (prev: SettingsState) => Promise<SettingsState>;
  children: string;
  variant?: "primary" | "secondary" | "ghost";
}) {
  const [state, run] = useActionState(action, {});
  return (
    <form action={run} className="flex flex-col items-start gap-2">
      <SubmitButtonVariant variant={variant}>{children}</SubmitButtonVariant>
      <FormError message={state.error} />
    </form>
  );
}
function SubmitButtonVariant({
  variant,
  children,
}: {
  variant: "primary" | "secondary" | "ghost";
  children: string;
}) {
  return variant === "primary" ? (
    <SubmitButton>{children}</SubmitButton>
  ) : (
    <Button type="submit" variant={variant}>
      {children}
    </Button>
  );
}

export function PauseCard({ paused, index }: { paused: boolean; index: number }) {
  return (
    <Card title={S.pause.title} index={index}>
      <p className="mb-4 text-body-m text-ink-muted">
        {paused ? S.pause.pausedNote : S.pause.body}
      </p>
      <p className="mb-3 text-label-s text-ink-brand" data-testid="visibility">
        {paused ? S.pause.on : S.pause.off}
      </p>
      {paused ? (
        <ActionButton action={resumeAccount} variant="primary">
          {S.pause.resume}
        </ActionButton>
      ) : (
        <ActionButton action={pauseAccount}>{S.pause.pauseCta}</ActionButton>
      )}
    </Card>
  );
}

export function NotificationsCard({
  values,
  index,
}: {
  values: Settings["notifications"];
  index: number;
}) {
  const [state, save] = useActionState(saveNotifications, {});
  return (
    <Card title={S.notifications.title} index={index} tone="bg-[#FFF6E0]">
      <p className="mb-4 text-body-s text-ink-muted">{S.notifications.body}</p>
      <form action={save} className="flex flex-col gap-1">
        {(Object.keys(LABELS) as NotificationKey[]).map((k) => (
          <label
            key={k}
            className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-b border-dashed border-line py-1 text-body-m text-ink last:border-0"
          >
            {LABELS[k]}
            {/* A taped switch: the real checkbox, drawn as a pill with a sliding dot. */}
            <input type="checkbox" name={k} defaultChecked={values[k]} className="peer sr-only" />
            <span
              aria-hidden="true"
              className="relative h-7 w-12 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5"
            />
          </label>
        ))}
        <div className="mt-3 flex items-center gap-3">
          <SubmitButtonVariant variant="secondary">{S.notifications.save}</SubmitButtonVariant>
          {state.saved && (
            <p role="status" className="text-label-s text-ink-brand">
              {S.notifications.saved}
            </p>
          )}
        </div>
        <FormError message={state.error} />
      </form>
    </Card>
  );
}

export function DeleteCard({
  erasesOn,
  index,
  unusedTickets = false,
}: {
  erasesOn: string | null;
  index: number;
  /** Holds a mixer ticket for a mixer still to come: warn that it won't be refunded. */
  unusedTickets?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (erasesOn) {
    const date = new Intl.DateTimeFormat("en-NG", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Africa/Lagos",
    }).format(new Date(erasesOn));
    return (
      <Card title={S.delete.title} index={index} tone="bg-[#FFD9CC]">
        <p className="mb-4 text-body-m text-ink" data-testid="deletion-pending">
          {S.delete.pending.replace("{date}", date)}
        </p>
        <ActionButton action={keepAccount} variant="primary">
          {S.delete.undo}
        </ActionButton>
      </Card>
    );
  }
  return (
    <Card title={S.delete.title} index={index}>
      <p className="mb-4 text-body-m text-ink-muted">{S.delete.body}</p>
      {asking ? (
        <div className="flex flex-col gap-3 rounded-[3px] bg-[#FFD9CC] p-4">
          <p className="text-label-m text-ink">{S.delete.sure}</p>
          {unusedTickets && <p className="text-body-s text-ink">{S.delete.tickets}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <ActionButton action={requestDeletion}>{S.delete.confirm}</ActionButton>
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
              {S.delete.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="ghost" onClick={() => setAsking(true)}>
          {S.delete.cta}
        </Button>
      )}
    </Card>
  );
}
