import type { Metadata } from "next";
import { ProfileScrapbook } from "@/components/profile/ProfileScrapbook";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { signOut } from "@/lib/auth/actions";

export const metadata: Metadata = { title: app.profile.title };

/** Design: "Profile — Mobile 390" (Scrapbook). It fills in from the member's profile in
 *  task 8; until onboarding exists everyone sees the unfinished scrapbook. */
export default function Page() {
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">
        {app.profile.title}
      </h1>
      <ProfileScrapbook
        profile={{}}
        actions={
          <form action={signOut}>
            <Button type="submit" variant="secondary">
              {app.settings.signOut}
            </Button>
          </form>
        }
      />
      <p className="text-body-s text-ink-muted">{app.profile.emptyNote}</p>
    </div>
  );
}
