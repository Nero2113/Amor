import app from "@/content/app.json";
import type { NotifyPayload } from "@/lib/push/core";

const P = app.push.organiser;

/** The push an organiser gets when an admin approves, declines or removes them. */
export function decisionPush(
  status: "approved" | "declined" | "removed",
  reason: string | null,
): NotifyPayload {
  if (status === "approved")
    return { title: P.approvedTitle, body: P.approvedBody, url: "/studio" };
  return {
    title: status === "declined" ? P.declinedTitle : P.removedTitle,
    body: reason ?? "",
    url: "/studio",
  };
}
