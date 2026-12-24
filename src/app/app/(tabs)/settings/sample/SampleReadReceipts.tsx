"use client";

import { ReadReceiptsCard } from "@/components/settings/ReadReceiptsCard";

/** Design preview: the switch works on screen; nothing is saved. */
export function SampleReadReceipts({ index }: { index: number }) {
  return <ReadReceiptsCard on index={index} save={async () => ({})} />;
}
