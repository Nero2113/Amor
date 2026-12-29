import type { Metadata } from "next";
import { Suspense } from "react";
import { EditSections } from "@/components/profile/EditSections";
import app from "@/content/app.json";
import { loadPhotos } from "@/lib/photos/data";
import { loadEditor } from "@/lib/profile/editor";
import { loadVoice } from "@/lib/voice/data";

const ED = app.profile.editor;
export const metadata: Metadata = { title: ED.title };

async function Sections() {
  const { supabase, uid } = await loadEditor();
  const [photos, voice] = await Promise.all([loadPhotos(supabase, uid), loadVoice(supabase, uid)]);
  return <EditSections uid={uid} photos={photos.length} voice={!!voice} />;
}

/** Edit profile: every part of the scrapbook in one place, each opening its own page. */
export default function Page() {
  return (
    <div className="flex w-full max-w-[48rem] flex-1 flex-col gap-5 self-stretch lg:self-center">
      <h1 className="animate-rise text-heading-l text-ink lg:text-display-l">{ED.title}</h1>
      <p className="text-body-m text-ink-muted">{ED.lead}</p>
      <Suspense>
        <Sections />
      </Suspense>
    </div>
  );
}
