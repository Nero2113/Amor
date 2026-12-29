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
  early = null,
}: {
  now: string;
  paid: string | null;
  vip: boolean;
  changed: boolean;
  /** `?early=1`: the general sale opens in 20 hours (`&plus=1`: as a Plus member). */
  early?: { plus: boolean } | null;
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
      early={
        early
          ? { until: new Date(Date.parse(now) + 20 * 3600000).toISOString(), plus: early.plus }
          : null
      }
    />
  );
}
