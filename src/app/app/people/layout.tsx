import { Suspense } from "react";
import { Logo } from "@/components/ui/Logo";
import { StandingGate } from "@/components/standing/StandingGate";
import { BackButton } from "@/components/ui/BackButton";
import app from "@/content/app.json";

/**
 * Another member's profile opens full screen, with a back arrow instead of the tab bar (as
 * when tapping a card in Discover). No part of this layout reads the address, so pages with
 * a member's id in it can render without waiting for it.
 */
export default function PeopleLayout({ children }: LayoutProps<"/app/people">) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="relative z-10 flex items-center gap-2 bg-surface px-2 py-2 [view-transition-class:chrome] [view-transition-name:amor-app-header] lg:px-8">
        <BackButton fallback="/discover">
          <span aria-hidden="true">‹</span>
          <span className="sr-only">{app.people.back}</span>
        </BackButton>
        <Logo className="text-heading-l" />
      </header>
      <Suspense>
        <StandingGate />
      </Suspense>
      <main className="bg-doodle-light flex flex-1 flex-col items-center bg-app px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] lg:px-16 lg:py-12">
        {children}
      </main>
    </div>
  );
}
