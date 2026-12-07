"use client";

import { useMemo } from "react";
import { MixerPage } from "@/components/mixers/MixerPage";
import {
  SAMPLE_CLASSES,
  SAMPLE_GUESTS,
  SAMPLE_REQUESTS,
  sampleActions,
  sampleMixer,
  sampleTicket,
} from "@/components/mixers/sample";

/** Design preview: buying, the ticket, VIP guests and requests work on screen; nothing is saved. */
export function SampleMixer({
  now,
  paid,
  vip,
  changed,
}: {
  now: string;
  paid: string | null;
  vip: boolean;
  changed: boolean;
}) {
  const actions = useMemo(() => sampleActions(now), [now]);
  return (
    <MixerPage
      mixer={sampleMixer(now)}
      classes={SAMPLE_CLASSES}
      ticket={vip ? sampleTicket(now, true, changed) : null}
      paidRef={paid}
      guests={SAMPLE_GUESTS}
      requests={vip ? SAMPLE_REQUESTS : []}
      actions={actions}
      now={now}
    />
  );
}
