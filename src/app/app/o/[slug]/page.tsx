import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { OrganiserPage } from "@/components/events/OrganiserPage";
import app from "@/content/app.json";
import { myCity } from "@/lib/cities/data";
import { checkInAction, followOrganiserAction } from "@/lib/events/actions";
import { loadOrganiserPage } from "@/lib/events/data";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: app.organiserPage.title };

async function Body({ params }: PageProps<"/app/o/[slug]">) {
  await connection();
  const { slug } = await params;
  const supabase = await createServerClient();
  const page = await loadOrganiserPage(supabase, slug);
  if (!page) notFound();
  return (
    <OrganiserPage
      page={page}
      city={(await myCity(supabase)).name}
      now={new Date().toISOString()}
      actions={{ checkIn: checkInAction }}
      follow={followOrganiserAction}
    />
  );
}

/** Design: an approved organiser's page, to open and follow. */
export default function Page(props: PageProps<"/app/o/[slug]">) {
  return (
    <Suspense>
      <Body {...props} />
    </Suspense>
  );
}
