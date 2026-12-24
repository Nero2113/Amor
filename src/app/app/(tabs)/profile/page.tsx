import { PlusProfileCard } from "@/components/plus/PlusProfileCard";
import { FinishProfileCard } from "@/components/profile/FinishProfileCard";
import { loadMissingParts } from "@/lib/profile/editor";
import { loadPlus } from "@/lib/plus/data";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import type { ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import { loadScrapbook } from "@/lib/profile/data";
import { createServerClient } from "@/lib/supabase/server";
import { ProfileScrapbook } from "@/components/profile/ProfileScrapbook";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

export const metadata: Metadata = { title: app.profile.title };

/** The member's own scrapbook; anything missing shows as an empty slot to fill in. */
async function MyScrapbook() {
  await connection(); // per-request: never part of the prerendered shell
  let profile: ScrapbookProfile | null = null;
  let me: string | undefined;
  try {
    const supabase = await createServerClient();
    const { data } = await supabase.auth.getClaims();
    me = data?.claims?.sub;
    if (me) profile = await loadScrapbook(supabase, me);
  } catch (e) {
    unstable_rethrow(e); // let Next.js handle its own signals (e.g. request-time rendering)
    console.error(e); // a data error: show the unfinished scrapbook rather than an error page
  }
  return <Book profile={profile ?? {}} me={me} />;
}

function Book({ profile, me }: { profile: ScrapbookProfile; me?: string }) {
  return (
    <>
      <ProfileScrapbook
        profile={profile}
        actions={
          <>
            {me && profile.name && <Button href="/profile/edit">{app.profile.edit}</Button>}
            {me && profile.name && (
              <Button href={`/people/${me}`} variant="secondary">
                {app.people.previewButton}
              </Button>
            )}
            <Button href="/settings" variant="ghost">
              {app.settings.open}
            </Button>
          </>
        }
      />
      {!profile.name && <p className="text-body-s text-ink-muted">{app.profile.emptyNote}</p>}
    </>
  );
}

/** What was skipped at sign-up, for finished members. */
async function FinishCard() {
  await connection();
  let missing: Awaited<ReturnType<typeof loadMissingParts>> = [];
  try {
    const supabase = await createServerClient();
    const { data } = await supabase.auth.getClaims();
    const uid = data?.claims?.sub;
    if (uid) missing = await loadMissingParts(supabase, uid);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e); // a reminder card is never worth an error page
  }
  return <FinishProfileCard missing={missing} />;
}

/** What Amor Plus adds, for members without it. */
async function PlusCard() {
  await connection();
  const plus = await loadPlus(await createServerClient()).catch(() => null);
  return plus && !plus.active ? <PlusProfileCard /> : null;
}

/** "Saved" after coming back from an Edit profile page. */
async function SavedNote({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  if ((await searchParams).saved !== "1") return null;
  return (
    <p
      role="status"
      className="-rotate-1 self-start rounded-[3px] bg-[#E4F0D8] px-3 py-2 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.1)]"
    >
      {app.profile.editor.saved}
    </p>
  );
}

/** Design: "Profile — Mobile 390" (Scrapbook). */
export default function Page({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">
        {app.profile.title}
      </h1>
      <Suspense>
        <SavedNote searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <FinishCard />
      </Suspense>
      <Suspense>
        <MyScrapbook />
      </Suspense>
      <Suspense>
        <PlusCard />
      </Suspense>
    </div>
  );
}
