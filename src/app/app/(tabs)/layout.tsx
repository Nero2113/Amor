import { Suspense } from "react";
import { Logo } from "@/components/ui/Logo";
import { HomeSafeBanner } from "@/components/dates/HomeSafeBanner";
import { StandingGate } from "@/components/standing/StandingGate";
import { BottomNav, Sidebar } from "@/components/ui/AppNav";
import { PageBack } from "@/components/ui/PageBack";
import { PageTransition } from "@/components/ui/PageTransition";

/** Design: "Discover — Mobile 390" / "Discover — Desktop 1440". */
export default function TabsLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex min-h-dvh bg-app">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-10 flex items-center justify-between bg-surface px-4 py-3 [view-transition-class:chrome] [view-transition-name:amor-app-header] lg:hidden">
          <Logo className="text-heading-l" />
        </header>
        <PageTransition>
          <main className="bg-doodle-light flex flex-1 bg-app flex-col items-center justify-center px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:px-16 lg:py-12">
            <PageBack />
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
    </div>
  );
}
