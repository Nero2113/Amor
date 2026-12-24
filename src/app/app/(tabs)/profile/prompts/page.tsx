import type { Metadata } from "next";
import { Suspense } from "react";
import { PromptsForm } from "@/components/onboarding/PromptsForm";
import { EditFrame } from "@/components/profile/EditFrame";
import app from "@/content/app.json";
import { loadPromptChoices } from "@/lib/onboarding/prompt-choices";
import { loadEditor } from "@/lib/profile/editor";

const S = app.profile.editor.sections.prompts;
export const metadata: Metadata = { title: S.title };

async function Body() {
  const { supabase, uid, profile } = await loadEditor();
  const { offered, initial } = await loadPromptChoices(supabase, uid, profile?.city_id);
  return <PromptsForm prompts={offered} initial={initial} next="profile" />;
}

/** Edit profile › Prompts: change the questions or rewrite the answers. */
export default function Page() {
  return (
    <EditFrame title={S.title} lead={S.body}>
      <Suspense>
        <Body />
      </Suspense>
    </EditFrame>
  );
}
