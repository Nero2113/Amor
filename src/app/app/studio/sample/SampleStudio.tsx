"use client";

import { useMemo } from "react";
import { Studio } from "@/components/studio/Studio";
import type { MediaActions, StudioMedia } from "@/lib/studio/types";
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
type As = "applicant" | "pending" | "approved" | "declined" | "removed";
const STATUS: Record<As, OrganiserStatus> = {
  applicant: null,
  pending: { status: "pending", reason: null },
  approved: { status: "approved", reason: null, unseen: true },
  declined: { status: "declined", reason: "We couldn't check your page", unseen: true },
  removed: { status: "removed", reason: "Fake events", unseen: true },
};

export function SampleStudio({ now, as }: { now: string; as: As }) {
  const { db, actions, media, approve, seen } = useMemo(() => {
    const db: { status: OrganiserStatus; events: OrgEvent[]; media: StudioMedia[] } = {
      status: STATUS[as],
      media: [
        {
          id: "00000000-0000-4000-8000-000000000801",
          eventId: "00000000-0000-4000-8000-000000000701",
          kind: "trailer",
          status: "declined",
          reason: "Shows people who didn't agree to be filmed",
          url: null,
        },
      ],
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
          category: "party",
          priceNaira: 3000,
          dressCode: null,
          ageMin: null,
          ageMax: null,
          capacity: null,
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
          category: "other",
          priceNaira: null,
          dressCode: null,
          ageMin: null,
          ageMax: null,
          capacity: null,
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
        const newId = id ?? crypto.randomUUID();
        if (id) db.events = db.events.map((e) => (e.id === id ? { ...e, ...f, area } : e));
        else
          db.events = [
            {
              id: newId,
              ...f,
              area,
              description: f.description || null,
              code: newCode(),
              status: "live",
              checkins: null,
            },
            ...db.events,
          ];
        return { id: newId };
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
    const put = (eventId: string, kind: "poster" | "trailer", url: string) => {
      db.media = [
        ...db.media.filter((m) => !(m.eventId === eventId && m.kind === kind)),
        { id: crypto.randomUUID(), eventId, kind, status: "waiting", reason: null, url },
      ];
      return { media: db.media };
    };
    const m: MediaActions & { list: () => Promise<StudioMedia[]> } = {
      list: async () => db.media,
      uploadPoster: async (eventId, form) =>
        put(eventId, "poster", URL.createObjectURL(form.get("poster") as File)),
      startTrailer: async () => ({ path: "preview", token: "preview" }),
      finishTrailer: async (eventId) => put(eventId, "trailer", ""),
      remove: async (eventId, kind) => {
        db.media = db.media.filter((x) => !(x.eventId === eventId && x.kind === kind));
        return { media: db.media };
      },
    };
    return {
      db,
      actions: a,
      media: m,
      approve: () => (db.status = { status: "approved", reason: null }),
      seen: async () => {
        if (db.status) db.status = { ...db.status, unseen: false };
      },
    };
  }, [now, as]);
  return (
    <Studio
      initialStatus={STATUS[as]}
      initialEvents={as === "approved" ? db.events : []}
      initialMedia={as === "approved" ? db.media : []}
      areas={AREAS}
      actions={actions}
      media={media}
      onSeen={seen}
      now={now}
      previewApprove={approve}
      uploadTrailerOverride={(id, file) => media.finishTrailer(id, URL.createObjectURL(file))}
    />
  );
}
