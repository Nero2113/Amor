"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import { safeNextPath } from "./next-path";
import { PENDING_COOKIE, PENDING_MAX_AGE, readPending } from "./pending";

export type FormState = { error?: string; notice?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return { error: app.signIn.errors.invalidEmail };
  const failed = await requestCode(email);
  if (failed) return failed;
  const next = safeNextPath(String(form.get("next") ?? ""));
  (await cookies()).set(PENDING_COOKIE, JSON.stringify({ email, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PENDING_MAX_AGE,
  });
  redirect("/sign-in/code");
}

/** "Send a new code" on the code screen. */
export async function resendCode(): Promise<FormState> {
  const pending = readPending((await cookies()).get(PENDING_COOKIE)?.value);
  if (!pending) redirect("/sign-in");
  return (await requestCode(pending.email)) ?? { notice: app.code.resent };
}

/** Step 2: check the code. On success Supabase sets the session cookies. */
export async function verifyCode(_prev: FormState, form: FormData): Promise<FormState> {
  const jar = await cookies();
  const pending = readPending(jar.get(PENDING_COOKIE)?.value);
  if (!pending) redirect("/sign-in");
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(token)) return { error: app.code.errors.format };
  const supabase = await createServerClient();
  const { error } = await supabase.auth.verifyOtp({ email: pending.email, token, type: "email" });
  if (error) return { error: app.code.errors.invalid };
  jar.delete(PENDING_COOKIE);
  redirect(safeNextPath(pending.next));
}

export async function signOut() {
  const supabase = await createServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
