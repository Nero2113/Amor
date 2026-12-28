import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EventDoor } from "@/components/studio/EventDoor";
import app from "@/content/app.json";
import { doorEventAction } from "@/lib/events/door";

export const metadata: Metadata = { title: app.studio.door.open, robots: { index: false } };

async function Body({ params }: PageProps<"/app/studio/events/[id]/door">) {
  await connection();
  const { id } = await params;
  const event = await doorEventAction(id); // null for anyone who can't scan it
  if (event === "off") return <p className="text-body-m text-ink">{app.studio.door.off}</p>;
  if (!event) notFound();
  return <EventDoor eventId={id} name={event.name} />;
}

/** Scanning tickets at the door (the organiser and their team). */
export default function EventDoorPage(props: PageProps<"/app/studio/events/[id]/door">) {
  return (
    <Suspense>
      <Body {...props} />
    </Suspense>
  );
}
