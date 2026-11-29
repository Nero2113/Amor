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
import { signOut } from "@/lib/auth/actions";

export const metadata: Metadata = { title: app.profile.title };

/** The member's own scrapbook; anything missing shows as an empty slot to fill in. */
async function MyScrapbook() {
  await connection(); // per-request: never part of the prerendered shell
  let profile: ScrapbookProfile | null = null;
  try {
    const supabase = await createServerClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) profile = await loadScrapbook(supabase, data.claims.sub);
  } catch (e) {
    unstable_rethrow(e); // let Next.js handle its own signals (e.g. request-time rendering)
    console.error(e); // a data error: show the unfinished scrapbook rather than an error page
  }
  return <Book profile={profile ?? {}} />;
}

function Book({ profile }: { profile: ScrapbookProfile }) {
  return (
    <>
      <ProfileScrapbook
        profile={profile}
        actions={
          <form action={signOut}>
            <Button type="submit" variant="secondary">
              {app.settings.signOut}
            </Button>
          </form>
        }
      />
      {!profile.name && <p className="text-body-s text-ink-muted">{app.profile.emptyNote}</p>}
    </>
  );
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
    </div>
  );
}
