"use client";

import { useId, type InputHTMLAttributes } from "react";
import { cn } from "./cn";

/** Figma: Design system › Input (State = Default | Focus | Error). Label is always visible. */
export function Input({
  label,
  hint,
  error,
  className,
  id,
  ...rest
}: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={inputId} className="text-label-s text-ink">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "min-h-12 rounded-md bg-surface px-4 text-body-m text-ink placeholder:text-ink-muted",
          "border outline-none transition-colors focus-visible:border-2 focus-visible:border-focus focus-visible:outline-none",
          error ? "border-2 border-[var(--color-border-danger)]" : "border-line",
        )}
        {...rest}
      />
      {message && (
        <p id={messageId} className={cn("text-body-s", error ? "text-danger" : "text-ink-muted")}>
          {message}
        </p>
      )}
    </div>
  );
}
