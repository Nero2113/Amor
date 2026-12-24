"use server";

import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";

export type TraitsState = { saved?: boolean; error?: string };
const T = app.traits;

/** Save About me and My Type together (the database checks every choice). */
export async function saveTraits(_prev: TraitsState, form: FormData): Promise<TraitsState> {
  const supabase = await createServerClient();
  const one = (k: string) => String(form.get(k) ?? "") || null;
  const many = (k: string) => form.getAll(k).map(String);
  const num = (k: string) => {
    const n = Number(form.get(k) ?? "");
    return form.get(k) && Number.isInteger(n) ? n : null;
  };
  const [a, b] = await Promise.all([
    supabase.rpc("save_traits", {
      t: {
        height_in: num("heightIn"),
        build: one("build"),
        style: one("style"),
        personality: many("personality"),
      },
    }),
    supabase.rpc("save_my_type", {
      t: {
        height_min_in: num("heightMin"),
        height_max_in: num("heightMax"),
        age_min: num("ageMin"),
        age_max: num("ageMax"),
        builds: many("builds"),
        styles: many("styles"),
        personalities: many("personalities"),
        loves: many("loves"),
      },
    }),
  ]);
  const error = a.error ?? b.error;
  if (b.error?.code === "P0001") return { error: T.tooOften };
  if (error) {
    if (error.code !== "23514") console.error(`traits: not saved (${error.code})`);
    return { error: T.failed };
  }
  return { saved: true };
}
