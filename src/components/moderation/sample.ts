import type { QueueItem, ReportDetail } from "@/lib/moderation/types";

/** Made-up reports for design previews (no real people). */
export function sampleQueue(now: Date): QueueItem[] {
  const at = (m: number) => new Date(now.getTime() + m * 60000).toISOString();
  return [
    {
      reportId: "00000000-0000-4000-8000-0000000000e1",
      reportedName: "Femi",
      reason: "danger",
      urgent: true,
      createdAt: at(-80),
      dueAt: at(-20),
      overdue: true,
      earlierReports: 1,
    },
    {
      reportId: "00000000-0000-4000-8000-0000000000e2",
      reportedName: "Kunle",
      reason: "scam",
      urgent: false,
      createdAt: at(-300),
      dueAt: at(60 * 19),
      overdue: false,
      earlierReports: 0,
    },
    {
      reportId: "00000000-0000-4000-8000-0000000000e3",
      reportedName: "Tobi",
      reason: "fake",
      urgent: false,
      createdAt: at(-60),
      dueAt: at(60 * 23),
      overdue: false,
      earlierReports: 0,
    },
  ];
}

export function sampleReport(now: Date): ReportDetail {
  const at = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
  return {
    id: "00000000-0000-4000-8000-0000000000e2",
    reason: "scam",
    urgent: false,
    note: "He asked for money twice, then wanted to move to WhatsApp.",
    createdAt: at(300),
    status: "open",
    reported: { id: "00000000-0000-4000-8000-0000000000f1", name: "Kunle", status: "active" },
    context: [
      {
        position: 1,
        sender: "reported",
        kind: "text",
        body: "Hey beautiful, how was your day?",
        flags: [],
        sentAt: at(400),
      },
      {
        position: 2,
        sender: "reporter",
        kind: "text",
        body: "Good thanks! Yours?",
        flags: [],
        sentAt: at(390),
      },
      {
        position: 3,
        sender: "reported",
        kind: "text",
        body: "Abeg send me 20k for data, I'll pay you back",
        flags: ["money"],
        sentAt: at(380),
      },
      {
        position: 4,
        sender: "reported",
        kind: "text",
        body: "Or just chat me on WhatsApp 0803 123 4567",
        flags: ["off_app"],
        sentAt: at(370),
      },
    ],
    date: {
      spotName: "Terra Kulture",
      spotAddress: "1376 Tiamiyu Savage St",
      status: "set",
      startsAt: "2026-12-05T13:00:00Z",
      endsAt: "2026-12-05T15:00:00Z",
    },
    history: [],
  };
}
