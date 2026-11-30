"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { normalizeEmail } from "./email";
import { safeNextPath } from "./next-path";
import { PENDING_COOKIE, PENDING_MAX_AGE, readPending } from "./pending";

export type FormState = { error?: string; notice?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The pending-sign-in cookie: the email and where to go next, for 10 minutes, never in the URL. */
const PENDING_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: PENDING_MAX_AGE,
};

async function requestCode(email: string): Promise<FormState | null> {
  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (!error) return null;
  if (error.status === 429 || error.code === "over_email_send_rate_limit") {
    return { error: app.signIn.errors.rateLimited };
  }
  if (error.code === "validation_failed" || error.code === "email_address_invalid") {
    return { error: app.signIn.errors.invalidEmail };
  }
  console.error("sign-in: could not send code", error.code ?? error.status);
  return { error: app.signIn.errors.generic };
}

/** Step 1: email → send a 6-digit code, remember the email, go to the code screen. */
export async function sendCode(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(String(form.get("email") ?? ""));
  if (email.length > 254 || !EMAIL.test(email))
    return { error: app.signIn.errors.invalidEmail, email };
  // A banned email can't come back as a new account (their own banned account can still sign
  // in, to see the ban and appeal). No code is sent.
  const admin = createAdminClient();
  if (admin) {
    const { data: refused } = await admin.rpc("email_refused", { p_email: email });
    if (refused) return { error: app.signIn.errors.refused, email };
  }
  const failed = await requestCode(email);
  if (failed) return { ...failed, email };
  // Where the person was going: the sign-in page's own ?next= (sent as the Referer by the
  // browser for same-site form posts). Always re-checked by safeNextPath.
  const referer = (await headers()).get("referer");
  let nextRaw: string | null = null;
  try {
    nextRaw = referer ? new URL(referer).searchParams.get("next") : null;
  } catch {
    nextRaw = null;
  }
  const next = safeNextPath(nextRaw);
  (await cookies()).set(PENDING_COOKIE, JSON.stringify({ email, next }), PENDING_OPTIONS);
  redirect("/sign-in/code");
}

/** "Send a new code" on the code screen. */
export async function resendCode(): Promise<FormState> {
  const jar = await cookies();
  const pending = readPending(jar.get(PENDING_COOKIE)?.value);
  if (!pending) redirect("/sign-in");
  const failed = await requestCode(pending.email);
  if (failed) return failed;
  // A new code is valid for 10 minutes from now, so the sign-in window restarts too.
  jar.set(PENDING_COOKIE, JSON.stringify(pending), PENDING_OPTIONS);
  return { notice: app.code.resent };
}

/** Step 2: check the code. On success Supabase sets the session cookies. */
export async function verifyCode(_prev: FormState, form: FormData): Promise<FormState> {
  const jar = await cookies();
  const pending = readPending(jar.get(PENDING_COOKIE)?.value);
  if (!pending) redirect("/sign-in");
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return { error: app.code.errors.format };
  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: pending.email,
    token,
    type: "email",
  });
  if (error) return { error: app.code.errors.invalid };
  jar.delete(PENDING_COOKIE);
  // Next.js renders the redirect target in this same response (the proxy doesn't see it),
  // so choose here: members who haven't finished onboarding go there first.
  const onboarded = data.user?.app_metadata?.onboarded === true;
  redirect(onboarded ? safeNextPath(pending.next) : "/onboarding");
}

export async function signOut() {
  const supabase = await createServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
