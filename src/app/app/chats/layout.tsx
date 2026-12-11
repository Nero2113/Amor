import { Suspense } from "react";
import { Logo } from "@/components/ui/Logo";
import { StandingGate } from "@/components/standing/StandingGate";
import { BackButton } from "@/components/ui/BackButton";
import app from "@/content/app.json";

/** A chat opens full screen, with a back arrow instead of the tab bar (like a profile). */
export default function ChatLayout({ children }: LayoutProps<"/app/chats">) {
  return (
    <div className="flex h-dvh flex-col bg-app">
      <header className="relative z-10 flex items-center gap-2 bg-surface px-2 py-2 [view-transition-class:chrome] [view-transition-name:amor-app-header] lg:px-8">
        <BackButton fallback="/chats">
          <span aria-hidden="true">‹</span>
          <span className="sr-only">{app.chats.back}</span>
        </BackButton>
        <Logo className="text-heading-l" />
      </header>
      <Suspense>
        <StandingGate />
      </Suspense>
      <main className="bg-doodle-light flex min-h-0 flex-1 flex-col bg-app px-3 pt-4 lg:px-16">
        {children}
      </main>
    </div>
  );
}
