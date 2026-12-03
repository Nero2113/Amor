"use client";

import { useMemo } from "react";
import { Organise } from "@/components/organise/Organise";
import { applicationProblem, cleanApplication } from "@/lib/organise/application";
import type { OrgEvent, OrganiseActions, OrganiserStatus } from "@/lib/organise/types";

const AREAS = ["Ikeja", "Lekki Phase 1", "Victoria Island", "Yaba"].map((name, i) => ({
  id: i + 1,
  name,
}));
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () =>
  Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * 32)]).join("");

/** Design preview: applying, events, codes and the poster work on screen; nothing is saved. */
export function SampleOrganise({ now }: { now: string }) {
  const { actions, approve } = useMemo(() => {
    const db: { status: OrganiserStatus; events: OrgEvent[] } = {
      status: null,
      events: [
        {
          id: "00000000-0000-4000-8000-000000000701",
          name: "Afrobeats Night",
          venue: "The Rooftop VI",
          areaId: 3,
          area: "Victoria Island",
          startsAt: new Date(
            Math.floor(Date.parse(now) / 3600000) * 3600000 + 2 * 86400000,
          ).toISOString(),
          endsAt: new Date(
            Math.floor(Date.parse(now) / 3600000) * 3600000 + 2 * 86400000 + 4 * 3600000,
          ).toISOString(),
          link: "https://lagosvibes.example/afrobeats",
          description: null,
          code: "K7MQ3P",
          status: "live",
          checkins: null,
        },
        {
          id: "00000000-0000-4000-8000-000000000702",
          name: "Gallery Night",
          venue: "Lekki Art House",
          areaId: 3,
          area: "Lekki Phase 1",
          startsAt: new Date(
            Math.floor(Date.parse(now) / 3600000) * 3600000 - 2 * 86400000,
          ).toISOString(),
          endsAt: new Date(
            Math.floor(Date.parse(now) / 3600000) * 3600000 - 2 * 86400000 + 4 * 3600000,
          ).toISOString(),
          link: "https://artloverslagos.example",
          description: null,
          code: "GALN24",
          status: "live",
          checkins: 23,
        },
      ],
    };
    const a: OrganiseActions = {
      status: async () => db.status,
      events: async () => db.events,
      apply: async (application) => {
        const problem = applicationProblem(cleanApplication(application));
        if (problem) return { error: problem };
        db.status = { status: "pending", reason: null };
        return { ok: true };
      },
      save: async (id, f) => {
        const area = AREAS.find((x) => x.id === f.areaId)?.name ?? "";
        if (id) db.events = db.events.map((e) => (e.id === id ? { ...e, ...f, area } : e));
        else
          db.events = [
            {
              id: crypto.randomUUID(),
              ...f,
              area,
              description: f.description || null,
              code: newCode(),
              status: "live",
              checkins: null,
            },
            ...db.events,
          ];
        return { ok: true };
      },
      cancel: async (id) => {
        db.events = db.events.map((e) => (e.id === id ? { ...e, status: "cancelled" } : e));
        return { ok: true };
      },
      newCode: async (id) => {
        const code = newCode();
        db.events = db.events.map((e) => (e.id === id ? { ...e, code } : e));
        return { code };
      },
    };
    return { actions: a, approve: () => (db.status = { status: "approved", reason: null }) };
  }, [now]);
  return (
    <Organise
      initialStatus={null}
      initialEvents={[]}
      areas={AREAS}
      actions={actions}
      now={now}
      previewApprove={approve}
    />
  );
}
