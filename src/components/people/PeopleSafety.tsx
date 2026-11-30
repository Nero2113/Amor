"use client";

import { useRouter } from "next/navigation";
import { SafetyButton } from "@/components/safety/SafetyButton";

/** Report or block from someone's profile page; after a block, back to Discover. */
export function PeopleSafety({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return <SafetyButton person={{ id, name }} onBlocked={() => router.push("/discover")} />;
}
