import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DoorScan } from "@/components/moderation/DoorScan";
import app from "@/content/app.json";
import {
  doorListAction,
  loadMixerAction,
  removeTicketAction,
  scanAction,
} from "@/lib/mixers/admin-actions";

export const metadata: Metadata = {
  title: app.moderation.mixers.doorLink,
  robots: { index: false },
};

async function Body({ params }: PageProps<"/app/moderation/mixers/[id]/door">) {
  await connection();
  const { id } = await params;
  const mixer = await loadMixerAction(id); // null for anyone but admins
  if (!mixer) notFound();
  return (
    <DoorScan
      mixerId={id}
      mixerName={mixer.name}
      actions={{ door: doorListAction, scan: scanAction, removeTicket: removeTicketAction }}
    />
  );
}

/** Design: the door on the night (admins): scan tickets, see who sits together. */
export default function DoorPage(props: PageProps<"/app/moderation/mixers/[id]/door">) {
  return (
    <Suspense>
      <Body {...props} />
    </Suspense>
  );
}
