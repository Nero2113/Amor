import type { ReactNode } from "react";

/** Design: "Empty state" (sunset mark + heading + text). */
export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
        <circle
          data-testid="sunset-sun"
          className="animate-sunrise"
          cx="48"
          cy="40"
          r="36"
          fill="var(--color-bg-accent)"
        />
        <rect y="68" width="96" height="28" rx="8" fill="var(--color-bg-brand)" />
      </svg>
      <h1 className="text-heading-l text-ink lg:text-display-l">{title}</h1>
      <p className="max-w-[18.75rem] text-body-m text-ink-muted lg:max-w-[26.25rem]">{body}</p>
      {children}
    </div>
  );
}
