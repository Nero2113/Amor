"use server";

import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import type { AdminCity, TypedCity } from "./types";

/** Admins only: the database refuses everyone else (42501), and the page answers not-found. */
export async function adminCitiesAction(): Promise<{ cities: AdminCity[]; typed: TypedCity[] }> {
  const supabase = await createServerClient();
  const [{ data, error }, { data: typed }] = await Promise.all([
    supabase.rpc("admin_city_overview"),
    supabase.rpc("admin_typed_cities"),
  ]);
  if (error) notFound();
  return {
    cities: ((data ?? []) as Record<string, unknown>[]).map((c) => ({
      cityId: String(c.city_id),
      cityName: String(c.city_name),
      open: c.open === true,
      openedAt: (c.opened_at as string | null) ?? null,
      women: Number(c.women),
      men: Number(c.men),
      womenVerified: Number(c.women_verified),
      menVerified: Number(c.men_verified),
      typedNoArea: Number(c.typed_no_area),
    })),
    typed: ((typed ?? []) as Record<string, unknown>[]).map((t) => ({
      cityName: String(t.city_name),
      people: Number(t.people),
    })),
  };
}

/** Opens a city (exactly once). Pushes go out from /api/jobs/cities within a few minutes. */
export async function openCityAction(cityId: string): Promise<{ ok: boolean }> {
  if (typeof cityId !== "string" || cityId.length > 40) return { ok: false };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_open_city", { p_city: cityId });
  if (error) console.error(`cities: open failed (${error.code})`);
  return { ok: !error && data === true };
}
