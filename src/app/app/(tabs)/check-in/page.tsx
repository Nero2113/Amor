import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckInForm } from "@/components/events/CheckIn";
import app from "@/content/app.json";
import { checkInAction } from "@/lib/events/actions";

export const metadata: Metadata = { title: app.events.checkInTitle };

async function Body({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  await connection();
  const { code } = await searchParams;
  return (
    <CheckInForm
      actions={{ checkIn: checkInAction }}
      initialCode={typeof code === "string" ? code : ""}
    />
  );
}

/** Check in with an event's code (the poster's QR link opens this with the code filled in). */
export default function CheckInPage({ searchParams }: PageProps<"/app/check-in">) {
  return (
    <div className="flex w-full max-w-[28rem] flex-col gap-4">
      <h1 className="text-heading-l text-ink">{app.events.checkInTitle}</h1>
      <Suspense>
        <Body searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
