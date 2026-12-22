import { PlusProfileCard } from "@/components/plus/PlusProfileCard";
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
            {me && profile.name && (
              <Button href={`/people/${me}`} variant="secondary">
                {app.people.previewButton}
              </Button>
            )}
            {me && profile.name && (
              <Button href="/profile/traits" variant="ghost">
                {app.profile.editTraits}
              </Button>
            )}
            {me && profile.name && (
              <Button href="/profile/values" variant="ghost">
                {app.profile.editValues}
              </Button>
            )}
            {me && profile.name && !!profile.loves?.length && (
              <Button href="/profile/tastes" variant="ghost">
                {app.profile.editTastes}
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

/** What Amor Plus adds, for members without it. */
async function PlusCard() {
  await connection();
  const plus = await loadPlus(await createServerClient()).catch(() => null);
  return plus && !plus.active ? <PlusProfileCard /> : null;
}

/** Design: "Profile — Mobile 390" (Scrapbook). */
export default function Page() {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">
        {app.profile.title}
      </h1>
      <Suspense>
        <MyScrapbook />
      </Suspense>
      <Suspense>
        <PlusCard />
      </Suspense>
    </div>
  );
}
