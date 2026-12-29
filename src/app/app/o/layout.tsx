import { Suspense } from "react";
import { Logo } from "@/components/ui/Logo";
import { StandingGate } from "@/components/standing/StandingGate";
import { BackButton } from "@/components/ui/BackButton";
import app from "@/content/app.json";

/** An organiser's page opens full screen, with a back arrow to What's on (like their events). */
export default function OrganiserLayout({ children }: LayoutProps<"/app/o">) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="relative z-10 flex items-center gap-2 bg-surface px-2 py-2 [view-transition-class:chrome] [view-transition-name:amor-app-header] lg:px-8">
        <BackButton fallback="/events">
          <span aria-hidden="true">‹</span>
          <span className="sr-only">{app.mixers.back}</span>
        </BackButton>
        <Logo className="text-heading-l" />
      </header>
      <Suspense>
        <StandingGate />
      </Suspense>
      <main className="bg-doodle-light flex flex-1 flex-col bg-app px-4 pt-6 pb-10 lg:px-16">
        {children}
      </main>
    </div>
  );
}
