import type { ChatMessage, ChatPerson, ChatSummary } from "@/lib/chats/types";

/** Made-up chats for design previews (scenery photos, never real people). */
export function sampleChats(now: Date): ChatSummary[] {
  const ago = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
  const ahead = (m: number) => new Date(now.getTime() + m * 60000).toISOString();
  return [
    {
      matchId: "00000000-0000-4000-8000-00000000c4a1",
      person: {
        id: null,
        name: "Tolu",
        deleted: false,
        photo: {
          url: "/samples/lagoon-wide.jpg",
          width: 1600,
          height: 900,
          crop: { x: 0.4, y: 0.5, zoom: 1 },
        },
      },
      last: { kind: "text", body: "See you Saturday then!" },
      lastAt: ago(12),
      expiresAt: null,
    },
    {
      matchId: "00000000-0000-4000-8000-00000000c4a2",
      person: {
        id: null,
        name: "Chioma",
        deleted: false,
        photo: {
          url: "/samples/palm-tall.jpg",
          width: 800,
          height: 1400,
          crop: { x: 0.5, y: 0.4, zoom: 1 },
        },
      },
      lastAt: ago(60 * 18),
      expiresAt: ahead(60 * 53 + 20),
    },
    {
      matchId: "00000000-0000-4000-8000-00000000c4a3",
      person: { id: null, name: "Ngozi", deleted: false },
      last: { kind: "voice" },
      lastAt: ago(60 * 30),
      expiresAt: null,
    },
  ];
}

export const SAMPLE_PERSON: ChatPerson = {
  id: null,
  name: "Tolu",
  deleted: false,
  photo: {
    url: "/samples/lagoon-wide.jpg",
    width: 1600,
    height: 900,
    crop: { x: 0.4, y: 0.5, zoom: 1 },
  },
};

export function sampleThread(now: Date): ChatMessage[] {
  const ago = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
  return [
    {
      id: "s1",
      mine: false,
      kind: "text",
      body: "Hey! Your jollof answer had me laughing 😂",
      flags: [],
      at: ago(95),
    },
    {
      id: "s2",
      mine: true,
      kind: "text",
      body: "Party jollof is the only jollof. I will not be taking questions.",
      flags: [],
      at: ago(90),
    },
    {
      id: "s3",
      mine: false,
      kind: "text",
      body: "Fair. Suya on Saturday then?",
      flags: [],
      at: ago(80),
    },
    { id: "s3b", mine: true, kind: "voice", seconds: 24, flags: [], at: ago(60) },
    {
      id: "s4",
      mine: false,
      kind: "text",
      body: "Send me 5k for fuel abeg",
      flags: ["money"],
      at: ago(20),
    },
  ];
}
