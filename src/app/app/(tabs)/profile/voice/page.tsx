import type { Metadata } from "next";
import { Suspense } from "react";
import { EditFrame } from "@/components/profile/EditFrame";
import { VoiceRecorder } from "@/components/voice/VoiceRecorder";
import app from "@/content/app.json";
import { myCity } from "@/lib/cities/data";
import { doneWithVoice } from "@/lib/onboarding/actions";
import { loadEditor } from "@/lib/profile/editor";
import { loadVoice } from "@/lib/voice/data";

const S = app.profile.editor.sections.voice;
export const metadata: Metadata = { title: S.title };

async function Body() {
  const { supabase, uid, profile } = await loadEditor();
  return (
    <VoiceRecorder
      initial={await loadVoice(supabase, uid)}
      city={(await myCity(supabase)).name}
      name={profile?.first_name ?? ""}
      next={doneWithVoice}
      doneLabel={app.profile.editor.done}
    />
  );
}

/** Edit profile › Voice intro: record a new one or remove it (each saves as it happens). */
export default function Page() {
  return (
    <EditFrame title={S.title} lead={S.body}>
      <Suspense>
        <Body />
      </Suspense>
    </EditFrame>
  );
}
