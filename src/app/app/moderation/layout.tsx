import Link from "next/link";
import app from "@/content/app.json";

const M = app.moderation;

/** Staff area: its own plain header (no dating tabs), Reports and Appeals. */
export default function ModerationLayout({ children }: LayoutProps<"/app/moderation">) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-4 py-3 lg:px-8">
        <span className="text-heading-m text-ink-brand">
          amor <span className="text-ink-muted">· {M.title}</span>
        </span>
        <nav aria-label={M.title} className="flex flex-wrap gap-x-4 gap-y-1 text-label-m">
          <Link href="/moderation" className="text-ink underline-offset-4 hover:underline">
            {M.queue}
          </Link>
          <Link href="/moderation/appeals" className="text-ink underline-offset-4 hover:underline">
            {M.appeals}
          </Link>
          <Link
            href="/moderation/organisers"
            className="text-ink underline-offset-4 hover:underline"
          >
            {M.organisers.nav}
          </Link>
          <Link href="/moderation/mixers" className="text-ink underline-offset-4 hover:underline">
            {M.mixers.nav}
          </Link>
          <Link href="/moderation/cities" className="text-ink underline-offset-4 hover:underline">
            {M.cities.nav}
          </Link>
          <Link href="/moderation/moves" className="text-ink underline-offset-4 hover:underline">
            {M.moves.nav}
          </Link>
        </nav>
      </header>
      <main className="flex flex-1 flex-col px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
