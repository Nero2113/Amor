import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/SignInForm";
import app from "@/content/app.json";
import { siteUrl } from "@/lib/site/urls";
import { RememberPlus } from "@/components/app/RememberPlus";

export const metadata: Metadata = { title: app.signIn.title };

/** Design: "Sign in — Mobile 390" (wine doodles + card) / "Sign in — Desktop 1440". */
export default function SignInPage() {
  // "By continuing you agree to our Terms and Privacy policy." with the two names as links.
  const [before = "", rest = ""] = app.signIn.legal.split("Terms");
  const [middle = "", after = ""] = rest.split("Privacy policy");
  return (
    <main className="bg-doodle-dark lg:bg-doodle-light flex min-h-dvh flex-col justify-center gap-8 bg-brand px-4 py-10 lg:items-center lg:bg-app lg:px-16">
      {/* Signed-out page: forget this device's Plus status (the opening title's gold heart). */}
      <RememberPlus active={false} />
      <p className="text-display-l text-on-brand-accent lg:hidden" aria-hidden="true">
        amor
      </p>
      <div className="animate-rise flex w-full max-w-[27.5rem] flex-col gap-5 rounded-lg bg-surface p-6 shadow-sm lg:p-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-heading-l text-ink">{app.signIn.title}</h1>
          <p className="text-body-m text-ink-muted">{app.signIn.body}</p>
        </div>
        <SignInForm />
        <p className="text-body-s text-ink-muted">
          {before}
          <a className="underline underline-offset-2" href={siteUrl("/terms")}>
            Terms
          </a>
          {middle}
          <a className="underline underline-offset-2" href={siteUrl("/privacy")}>
            Privacy policy
          </a>
          {after}
        </p>
      </div>
    </main>
  );
}
