import Link from "next/link";
import app from "@/content/app.json";
import { Suspense } from "react";
import { connection } from "next/server";
import { ChatsDotSeed } from "@/components/ui/ChatsDotSeed";
import { ConsentUpdate } from "@/components/onboarding/ConsentUpdate";
import { PolicyUpdate } from "@/components/onboarding/PolicyUpdate";
import { giveSensitiveConsent, seenPolicyUpdate } from "@/lib/onboarding/actions";
import { needsPolicyNotice } from "@/lib/onboarding/versions";
import { loadUnseenMatchIds } from "@/lib/matches/data";
import { createServerClient } from "@/lib/supabase/server";
import { Logo } from "@/components/ui/Logo";
import { AppLogo } from "@/components/app/AppLogo";
import { HomeSafeBanner } from "@/components/dates/HomeSafeBanner";
import { StandingGate } from "@/components/standing/StandingGate";
import { BottomNav, QuickLinks, Sidebar } from "@/components/ui/AppNav";
import { PageBack } from "@/components/ui/PageBack";
import { PushPrompt } from "@/components/ui/PushPrompt";
import { PageTransition } from "@/components/ui/PageTransition";

/** Design: "Discover — Mobile 390" / "Discover — Desktop 1440". */
/** Members who joined before 2026-12-22 give explicit consent for sensitive data, once. */
async function SensitiveConsent() {
  await connection();
  let needed = false;
  try {
    const { data } = await (await createServerClient()).rpc("needs_sensitive_consent");
    needed = data === true;
  } catch {
    // asked next time
  }
  return needed ? <ConsentUpdate save={giveSensitiveConsent} /> : null;
}

/** The Privacy policy or Terms changed in a way that matters: members who agreed to an older version are told once. */
async function PolicyNotice() {
  await connection();
  let needed = false;
  try {
    const supabase = await createServerClient();
    const { data: claims } = await supabase.auth.getClaims();
    const uid = claims?.claims?.sub;
    if (uid) {
      const { data } = await supabase
        .from("consents")
        .select("privacy_version, sensitive_at")
        .eq("user_id", uid)
        .maybeSingle();
      needed = needsPolicyNotice(data);
    }
  } catch {
    // told next time
  }
  return needed ? <PolicyUpdate save={seenPolicyUpdate} /> : null;
}

/** A match you haven't opened yet puts a dot on Chats. */
async function NewMatchesSeed() {
  await connection();
  let on = false;
  try {
    const supabase = await createServerClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) on = (await loadUnseenMatchIds(supabase)).length > 0;
  } catch {
    // no dot is fine
  }
  return <ChatsDotSeed on={on} />;
}

export default function TabsLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-dvh bg-app">
      <Sidebar
        logo={
          <Suspense fallback={<Logo />}>
            <AppLogo />
          </Suspense>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-10 flex items-center justify-between bg-surface px-4 py-3 [view-transition-class:chrome] [view-transition-name:amor-app-header] lg:hidden">
          <Link
            href="/discover"
            aria-label={app.nav.home}
            className="inline-flex min-h-11 items-center rounded-sm focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Suspense fallback={<Logo className="text-heading-l" />}>
              <AppLogo className="text-heading-l" />
            </Suspense>
          </Link>
          <QuickLinks layout="bar" />
        </header>
        <PageTransition>
          <main className="bg-doodle-light flex flex-1 bg-app flex-col items-center justify-center px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:px-16 lg:py-12">
            <PageBack />
            <Suspense>
              <SensitiveConsent />
            </Suspense>
            <Suspense>
              <PolicyNotice />
            </Suspense>
            <PushPrompt />
            <Suspense>
              <HomeSafeBanner />
            </Suspense>
            {children}
          </main>
        </PageTransition>
      </div>
      <Suspense>
        <StandingGate />
      </Suspense>
      <BottomNav />
      <Suspense>
        <NewMatchesSeed />
      </Suspense>
    </div>
  );
}
