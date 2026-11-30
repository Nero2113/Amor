import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppealForm } from "@/components/standing/AppealForm";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { signOut } from "@/lib/auth/actions";
import { loadStanding } from "@/lib/moderation/data";
import { createServerClient } from "@/lib/supabase/server";

const S = app.standing;
export const metadata: Metadata = { title: S.bannedTitle, robots: { index: false } };

async function Body() {
  await connection();
  const standing = await loadStanding(await createServerClient());
  if (!standing?.banned) redirect("/discover");
  return (
    <>
      <p className="text-body-m text-ink">{S.bannedBody}</p>
      <section
        aria-labelledby="appeal"
        className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
      >
        <h2 id="appeal" className="text-heading-s text-ink">
          {S.appealTitle}
        </h2>
        {standing.canAppeal ? (
          <>
            <p className="text-body-s text-ink-muted">{S.appealBody}</p>
            <AppealForm />
          </>
        ) : (
          <p className="text-body-m text-ink">{standing.appealed ? S.appealSent : S.appealUsed}</p>
        )}
      </section>
    </>
  );
}

/** What a banned member sees: why, and their one appeal. */
export default function BannedPage() {
  return (
    <main className="bg-doodle-light flex min-h-dvh flex-col items-center bg-app px-4 py-10">
      <div className="flex w-full max-w-[36rem] flex-col gap-5">
        <h1 className="text-heading-l text-ink">{S.bannedTitle}</h1>
        <Suspense>
          <Body />
        </Suspense>
        <form action={signOut}>
          <Button type="submit" variant="ghost">
            {S.signOut}
          </Button>
        </form>
      </div>
    </main>
  );
}
