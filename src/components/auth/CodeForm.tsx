"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { resendCode, verifyCode } from "@/lib/auth/actions";

/**
 * Design: "Enter code" with six boxes. It is ONE real input (so paste, phone auto-fill
 * from the email and screen readers all just work) drawn over six boxes for the look.
 */
export function CodeForm() {
  const [state, verify, verifying] = useActionState(verifyCode, {});
  const [resent, resend, resending] = useActionState(resendCode, {});
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);
  const error = state.error ?? resent.error;
  return (
    <form action={verify} className="flex flex-col gap-6">
      <div className="relative">
        <label htmlFor="code" className="sr-only">
          {app.code.codeLabel}
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "code-error" : undefined}
          className="absolute inset-0 z-10 w-full cursor-text text-base opacity-0"
        />
        <div aria-hidden="true" className="grid grid-cols-6 gap-2">
          {Array.from({ length: 6 }, (_, i) => {
            const current = focused && i === Math.min(code.length, 5);
            return (
              <span
                key={i}
                className={cn(
                  "flex aspect-[5/6] items-center justify-center rounded-md bg-surface text-display-l text-ink transition-colors",
                  error
                    ? "border-2 border-[var(--color-border-danger)]"
                    : code[i]
                      ? "border-2 border-line-strong"
                      : "border border-line",
                  current && "border-2 border-focus",
                  code[i] && "animate-pop",
                )}
              >
                {code[i] ?? ""}
              </span>
            );
          })}
        </div>
      </div>
      {error && (
        <p id="code-error" role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={verifying} className="shine">
        {app.code.submit}
      </Button>
      <div className="flex flex-col items-center gap-1">
        <Button
          type="submit"
          variant="ghost"
          formAction={resend}
          formNoValidate
          disabled={resending}
        >
          {app.code.resend}
        </Button>
        <p role="status" className="text-body-s text-ink-muted">
          {resent.notice ?? ""}
        </p>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center px-3 text-label-m text-ink-muted underline-offset-2 hover:underline"
        >
          {app.code.changeEmail}
        </Link>
      </div>
    </form>
  );
}
