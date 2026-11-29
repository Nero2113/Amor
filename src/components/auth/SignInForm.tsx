"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import app from "@/content/app.json";
import { sendCode } from "@/lib/auth/actions";

/**
 * Email step. Rendered on the server and left uncontrolled, so anything typed before the
 * page's scripts arrive (slow connections) is kept. Where the person was going (`?next=`)
 * is read by the server action from the page address (see sendCode).
 */
export function SignInForm() {
  const [state, action, pending] = useActionState(sendCode, {});
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <Input
        // After a failed attempt React resets the form; this puts the email back.
        key={state.email ?? ""}
        defaultValue={state.email ?? ""}
        label={app.signIn.emailLabel}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        placeholder="temi@example.com"
        hint={app.signIn.emailHint}
        error={state.error}
      />
      <Button type="submit" size="lg" disabled={pending} className="shine">
        {app.signIn.submit}
      </Button>
    </form>
  );
}
