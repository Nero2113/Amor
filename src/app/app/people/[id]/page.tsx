import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PeopleSafety } from "@/components/people/PeopleSafety";
import { FullProfile } from "@/components/profile/FullProfile";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { loadScrapbook } from "@/lib/profile/data";
import { createServerClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const metadata: Metadata = { title: app.people.title, robots: { index: false } };

/**
 * Another member's full profile (the same view as on Discover, without Pass / Like), read as the viewer: row security decides who is visible, so a
 * paused, onboarding or (with the verification switch on) unverified member simply isn't
 * found. Opening your own id shows the preview of how others see you.
 */
async function Person({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub;
  let profile = null;
  try {
    profile = await loadScrapbook(supabase, id);
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
  }
  if (!profile?.name) notFound();
  const mine = me === id;
  return (
    <>
      {mine && (
        <div className="flex -rotate-[0.6deg] flex-wrap items-center justify-between gap-3 rounded-[3px] bg-[#FFE7B8] px-4 py-3 shadow-[0_2px_6px_rgba(46,10,20,0.12)]">
          <p className="text-label-m text-ink">{app.people.preview}</p>
          <Button href="/profile" variant="ghost">
            {app.people.backToProfile}
          </Button>
        </div>
      )}
      <FullProfile profile={profile} headingLevel={1} />
      {!mine && (
        <div className="text-center">
          <PeopleSafety id={id} name={profile.name!} />
        </div>
      )}
    </>
  );
}

export default function Page({ params }: PageProps<"/app/people/[id]">) {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <Suspense>
        <Person params={params} />
      </Suspense>
    </div>
  );
}
