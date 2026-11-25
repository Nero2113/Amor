import type { ReactNode } from "react";
import { cn } from "./cn";

/** Figma: Design system › ChatBubble (From = Me | Them). */
export function ChatBubble({
  from,
  time,
  children,
  safetyTip,
}: {
  from: "me" | "them";
  time: string;
  children: ReactNode;
  safetyTip?: string;
}) {
  const mine = from === "me";
  return (
    <div
      className={cn(
        "flex max-w-[85%] flex-col gap-2 sm:max-w-sm",
        mine ? "items-end self-end" : "items-start self-start",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-1 rounded-lg px-4 py-3",
          mine ? "rounded-br-[6px] bg-brand text-on-brand" : "rounded-bl-[6px] bg-surface text-ink",
        )}
      >
        <p className="text-body-m">{children}</p>
        <time className={cn("text-label-s", mine ? "text-on-brand/80" : "text-ink-muted")}>
          {time}
        </time>
      </div>
      {safetyTip && (
        <p role="note" className="rounded-md bg-highlight px-3 py-2 text-body-s text-on-accent">
          {safetyTip}
        </p>
      )}
    </div>
  );
}
