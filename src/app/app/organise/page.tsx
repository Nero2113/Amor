import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Organise } from "@/components/organise/Organise";
import app from "@/content/app.json";
import {
  applyAction,
  cancelEventAction,
  newCodeAction,
  organiserEventsAction,
  organiserStatusAction,
  saveEventAction,
} from "@/lib/organise/actions";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.organise.title, robots: { index: false } };

async function Body() {
  await connection();
  const status = await organiserStatusAction();
  const events = status?.status === "approved" ? await organiserEventsAction() : [];
  const supabase = await createServerClient();
  const { data: areas } = await supabase
    .from("areas")
    .select("id, name")
    .eq("city_id", "lagos")
    .order("name");
  return (
    <Organise
      initialStatus={status}
      initialEvents={events}
      areas={(areas ?? []) as { id: number; name: string }[]}
      now={new Date().toISOString()}
      actions={{
        apply: applyAction,
        save: saveEventAction,
        cancel: cancelEventAction,
        newCode: newCodeAction,
        events: organiserEventsAction,
        status: organiserStatusAction,
      }}
    />
  );
}

export default function OrganisePage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
