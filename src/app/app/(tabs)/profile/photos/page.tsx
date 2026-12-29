import type { Metadata } from "next";
import { Suspense } from "react";
import { PhotoBoard } from "@/components/photos/PhotoBoard";
import { EditFrame } from "@/components/profile/EditFrame";
import app from "@/content/app.json";
import { saveProfilePhotos } from "@/lib/photos/actions";
import { loadPhotos } from "@/lib/photos/data";
import { loadEditor } from "@/lib/profile/editor";

const S = app.profile.editor.sections.photos;
export const metadata: Metadata = { title: S.title };

async function Body() {
  const { supabase, uid } = await loadEditor();
  return (
    <PhotoBoard
      initial={await loadPhotos(supabase, uid)}
      save={saveProfilePhotos}
      saveLabel={app.profile.editor.save}
    />
  );
}

/** Edit profile › Photos: the same board as sign-up, saving back to the profile. */
export default function Page() {
  return (
    <EditFrame title={S.title} lead={S.body}>
      <Suspense>
        <Body />
      </Suspense>
    </EditFrame>
  );
}
