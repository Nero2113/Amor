"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import app from "@/content/app.json";
import { sendCode } from "@/lib/auth/actions";

/** Email step. `next` (where the person was going) rides along in a hidden field. */
export function SignInForm() {
  const [state, action, pending] = useActionState(sendCode, {});
  const [email, setEmail] = useState("");
  const next = useSearchParams().get("next") ?? "";
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Input
        label={app.signIn.emailLabel}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        placeholder="temi@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint={app.signIn.emailHint}
        error={state.error}
      />
      <Button type="submit" size="lg" disabled={pending} className="shine">
        {app.signIn.submit}
      </Button>
    </form>
  );
}
