import "server-only";
import type { createServerClient } from "@/lib/supabase/server";
import { EMPTY_TYPE, type AboutMe, type MyType } from "./lists";

type Client = Awaited<ReturnType<typeof createServerClient>>;

export async function loadMyTraits(
  supabase: Client,
  uid: string,
): Promise<{ about: AboutMe; type: MyType }> {
  const [{ data: t }, { data: m }] = await Promise.all([
    supabase
      .from("profile_traits")
      .select("height, build, style, personality")
      .eq("user_id", uid)
      .maybeSingle(),
    supabase
      .from("my_type")
      .select("heights, builds, styles, personalities, loves")
      .eq("user_id", uid)
      .maybeSingle(),
  ]);
  return {
    about: {
      ...(t?.height ? { height: t.height as string } : {}),
      ...(t?.build ? { build: t.build as string } : {}),
      ...(t?.style ? { style: t.style as string } : {}),
      personality: (t?.personality as string[]) ?? [],
    },
    type: m ? (m as MyType) : EMPTY_TYPE,
  };
}

/** What others may see about someone: height, style, personality (never build). */
export async function loadPublicTraits(supabase: Client, uid: string) {
  const { data } = await supabase.rpc("public_traits", { pid: uid });
  const r = (data ?? [])[0] as
    { height: string | null; style: string | null; personality: string[] } | undefined;
  if (!r) return null;
  return {
    height: r.height ?? undefined,
    style: r.style ?? undefined,
    personality: r.personality ?? [],
  };
}
