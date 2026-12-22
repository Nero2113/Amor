"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import { resendCode, verifyCode } from "@/lib/auth/actions";

/**
 * Design: "Enter code" with six boxes. It is ONE real input (so paste, phone auto-fill
 * from the email and screen readers all just work) drawn over six boxes for the look.
 */
type Stamped = { error?: string; notice?: string; at?: number };

export function CodeForm() {
  // Each answer is stamped, so the screen shows the newest one (a "wait a minute" from Send a new
  // code mustn't hide behind an older "That code didn't work").
  const [state, verify, verifying] = useActionState(
    async (prev: Stamped, form: FormData): Promise<Stamped> => ({
      ...(await verifyCode(prev, form)),
      at: Date.now(),
    }),
    {},
  );
  const [resent, resend, resending] = useActionState(
    async (): Promise<Stamped> => ({ ...(await resendCode()), at: Date.now() }),
    {},
  );
  const [code, setCode] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const clean = (v: string) => v.replace(/\D/g, "").slice(0, 6);
  // The input is uncontrolled so digits typed before the scripts load are kept;
  // once React takes over, show them in the boxes.
  useEffect(() => {
    if (input.current) setCode(clean(input.current.value));
  }, []);
  const [focused, setFocused] = useState(false);
  const newestIsResend = (resent.at ?? 0) > (state.at ?? 0);
  const error = newestIsResend ? resent.error : (state.error ?? resent.error);
  const notice = newestIsResend ? resent.notice : undefined;
  return (
    <form action={verify} onReset={() => setCode("")} className="flex flex-col gap-6">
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
          ref={input}
          defaultValue=""
          onInput={(e) => {
            const v = clean(e.currentTarget.value);
            if (e.currentTarget.value !== v) e.currentTarget.value = v;
            setCode(v);
          }}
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
          {notice ?? ""}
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
