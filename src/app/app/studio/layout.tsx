import { BackToAmor } from "@/components/ui/BackToAmor";
import { Logo } from "@/components/ui/Logo";
import app from "@/content/app.json";

/** Organiser Studio: its own plain header (no dating tabs); no dating profile needed. */
export default function StudioLayout({ children }: LayoutProps<"/app/studio">) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-4 py-3 lg:px-8 print:hidden">
        <BackToAmor />
        <span className="text-heading-m text-ink-brand">
          <Logo /> <span className="text-ink-muted">· {app.studio.short}</span>
        </span>
      </header>
      <main className="flex flex-1 flex-col px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[60rem] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
