import app from "@/content/app.json";
import { BackToAmor } from "@/components/ui/BackToAmor";
import { Logo } from "@/components/ui/Logo";

/** Staff area for date spots: its own plain header (no dating tabs), like moderation. */
export default function VenuesLayout({ children }: LayoutProps<"/app/venues">) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-4 py-3 lg:px-8">
        <BackToAmor />
        <span className="text-heading-m text-ink-brand">
          <Logo /> <span className="text-ink-muted">· {app.venues.title}</span>
        </span>
      </header>
      <main className="flex flex-1 flex-col px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
