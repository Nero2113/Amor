import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Organisers } from "@/components/moderation/Organisers";
import app from "@/content/app.json";
import {
  decideOrganiserAction,
  listOrganisersAction,
  organiserEventsAdminAction,
  payoutProblemsAction,
  removeCheckinsAction,
  removeOrganiserAction,
} from "@/lib/moderation/organisers";

export const metadata: Metadata = {
  title: app.moderation.organisers.title,
  robots: { index: false },
};

async function Body() {
  await connection();
  const initial = await listOrganisersAction(); // not-found for anyone but admins
  const payouts = await payoutProblemsAction();
  return (
    <Organisers
      initial={initial}
      payoutProblems={payouts}
      actions={{
        list: listOrganisersAction,
        decide: decideOrganiserAction,
        remove: removeOrganiserAction,
        events: organiserEventsAdminAction,
        removeCheckins: removeCheckinsAction,
      }}
    />
  );
}

/** Design: organiser approvals (admins only). */
export default function OrganisersPage() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
