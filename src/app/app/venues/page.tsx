import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { VenueAdmin } from "@/components/venues/VenueAdmin";
import app from "@/content/app.json";
import { createServerClient } from "@/lib/supabase/server";
import {
  listSpotsAction,
  resolveFlagAction,
  saveSpotAction,
  setSpotActiveAction,
  spotFlagsAction,
} from "@/lib/venues/actions";

export const metadata: Metadata = { title: app.venues.title, robots: { index: false } };

async function Venues() {
  await connection();
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) notFound();
  const { data: ok } = await supabase.rpc("can_manage_spots", { uid });
  if (ok !== true) notFound(); // venue admins and admins only
  const { data: areas } = await supabase
    .from("areas")
    .select("id, name")
    .eq("city_id", "lagos")
    .order("name");
  return (
    <VenueAdmin
      areas={(areas ?? []) as { id: number; name: string }[]}
      actions={{
        list: listSpotsAction,
        save: saveSpotAction,
        setActive: setSpotActiveAction,
        flags: spotFlagsAction,
        resolve: resolveFlagAction,
      }}
    />
  );
}

export default function VenuesPage() {
  return (
    <Suspense>
      <Venues />
    </Suspense>
  );
}
