import Link from "next/link";
import { BackToAmor } from "@/components/ui/BackToAmor";
import { Logo } from "@/components/ui/Logo";
import { connection } from "next/server";
import { Suspense } from "react";
import { createServerClient } from "@/lib/supabase/server";
import app from "@/content/app.json";

const M = app.moderation;

/** Links to the admin-only pages (organisers, mixers, cities): moderators don't see them. */
async function AdminLinks() {
  await connection();
  const { data } = await (await createServerClient()).rpc("i_am_admin");
  if (data !== true) return null;
  return (
    <>
      <Link href="/moderation/organisers" className="text-ink underline-offset-4 hover:underline">
        {M.organisers.nav}
      </Link>
      <Link href="/moderation/mixers" className="text-ink underline-offset-4 hover:underline">
        {M.mixers.nav}
      </Link>
      <Link href="/moderation/cities" className="text-ink underline-offset-4 hover:underline">
        {M.cities.nav}
      </Link>
    </>
  );
}

/** Staff area: its own plain header (no dating tabs), Reports and Appeals. */
export default function ModerationLayout({ children }: LayoutProps<"/app/moderation">) {
  return (
    <div className="flex min-h-dvh flex-col bg-app">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-surface px-4 py-3 lg:px-8">
        <BackToAmor />
        <span className="text-heading-m text-ink-brand">
          <Logo /> <span className="text-ink-muted">· {M.title}</span>
        </span>
        <nav aria-label={M.title} className="flex flex-wrap gap-x-4 gap-y-1 text-label-m">
          <Link href="/moderation" className="text-ink underline-offset-4 hover:underline">
            {M.queue}
          </Link>
          <Link href="/moderation/appeals" className="text-ink underline-offset-4 hover:underline">
            {M.appeals}
          </Link>
          <Link href="/moderation/moves" className="text-ink underline-offset-4 hover:underline">
            {M.moves.nav}
          </Link>
          <Link href="/moderation/media" className="text-ink underline-offset-4 hover:underline">
            {app.settings.staff.media}
          </Link>
          <Link href="/moderation/tastes" className="text-ink underline-offset-4 hover:underline">
            {M.tastes.nav}
          </Link>
          <Suspense>
            <AdminLinks />
          </Suspense>
        </nav>
      </header>
      <main className="flex flex-1 flex-col px-4 py-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[72rem] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
