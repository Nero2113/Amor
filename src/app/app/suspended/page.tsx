import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { signOut } from "@/lib/auth/actions";
import { loadStanding } from "@/lib/moderation/data";
import { createServerClient } from "@/lib/supabase/server";

const S = app.standing;
export const metadata: Metadata = { title: S.suspendedTitle, robots: { index: false } };

async function Body() {
  await connection();
  const standing = await loadStanding(await createServerClient());
  if (standing?.banned) redirect("/banned");
  if (!standing?.suspendedUntil) redirect("/discover");
  const date = new Date(standing.suspendedUntil).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  });
  return <p className="text-body-m text-ink">{S.suspendedBody.replace("{date}", date)}</p>;
}

/** What a suspended member sees until the suspension ends. */
export default function SuspendedPage() {
  return (
    <main className="bg-doodle-light flex min-h-dvh flex-col items-center bg-app px-4 py-10">
      <div className="flex w-full max-w-[36rem] flex-col gap-5">
        <h1 className="text-heading-l text-ink">{S.suspendedTitle}</h1>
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
