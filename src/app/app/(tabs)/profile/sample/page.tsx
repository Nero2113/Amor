import { PlusProfileCard } from "@/components/plus/PlusProfileCard";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FinishProfileCard } from "@/components/profile/FinishProfileCard";
import { ProfileScrapbook } from "@/components/profile/ProfileScrapbook";
import { SAMPLE_PROFILE } from "@/components/profile/sample";
import { Button } from "@/components/ui/Button";
import { PenIcon } from "@/components/ui/icons";
import app from "@/content/app.json";

export const metadata: Metadata = { title: "Profile preview", robots: { index: false } };

/** The Profile tab filled in with sample data, for design reviews and the prototype.
 *  Hidden in production unless SHOW_DESIGN=1 (like the component gallery). */
export default function ProfilePreviewPage() {
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DESIGN !== "1") notFound();
  return (
    <div className="flex w-full max-w-[60rem] flex-1 flex-col gap-6 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">
        {app.profile.title}
      </h1>
      <FinishProfileCard missing={["values", "voice"]} />
      <ProfileScrapbook
        profile={SAMPLE_PROFILE}
        actions={
          <Button variant="primary">
            <PenIcon />
            {app.profile.edit}
          </Button>
        }
      />
      <PlusProfileCard />
    </div>
  );
}
