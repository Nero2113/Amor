"use client";

import { useMemo } from "react";
import { CheckInForm } from "@/components/events/CheckIn";
import { sampleCheckIn } from "@/components/events/sample";
import type { EventsActions } from "@/lib/events/types";

export function SampleCheckIn({ code }: { code: string }) {
  const actions = useMemo<EventsActions>(() => ({ checkIn: sampleCheckIn }), []);
  return <CheckInForm actions={actions} initialCode={code} />;
}
