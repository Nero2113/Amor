"use client";

import { IncognitoCard } from "@/components/settings/IncognitoCard";

/** The Incognito card with a stand-in save (nothing is stored). */
export function SampleIncognito({ plus }: { plus: boolean }) {
  return <IncognitoCard plus={plus} on={false} index={0} save={async () => ({})} />;
}
