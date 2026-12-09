import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cities } from "@/components/moderation/Cities";
import app from "@/content/app.json";
import { adminCitiesAction, openCityAction } from "@/lib/cities/admin-actions";

export const metadata: Metadata = { title: app.moderation.cities.title, robots: { index: false } };

async function Body() {
  await connection();
  const { cities, typed } = await adminCitiesAction(); // not-found for anyone but admins
  return (
    <Cities
      initial={cities}
      typed={typed}
      actions={{ list: adminCitiesAction, open: openCityAction }}
    />
  );
}

export default function Page() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
