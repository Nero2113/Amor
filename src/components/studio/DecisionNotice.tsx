"use client";
import { useSeen } from "@/lib/ui/seen";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { OrganiserStatus } from "@/lib/organise/types";

const N = app.studio.notice;

/** The admin's answer to an organiser application (or a removal), shown once until "Got it". */
export function DecisionNotice({
  status,
  onSeen,
  showOpen = true,
}: {
  status: NonNullable<OrganiserStatus>;
  onSeen: () => Promise<void>;
  showOpen?: boolean;
}) {
  // One id per decision, so a later decision (e.g. removed after approved) still shows.
  const [hidden, markHidden] = useSeen(
    `organiser-decision:${status.status}:${status.decidedAt ?? ""}`,
  );
  if (hidden || !status.unseen || status.status === "pending") return null;
  const approved = status.status === "approved";
  const title =
    status.status === "approved"
      ? N.approvedTitle
      : status.status === "declined"
        ? N.declinedTitle
        : N.removedTitle;
  return (
    <section
      role="status"
      aria-label={title}
      className={`flex flex-col gap-3 rounded-[4px] p-5 shadow-[0_3px_10px_rgba(46,10,20,0.12)] ${approved ? "bg-[#FFE7B8]" : "bg-surface"}`}
    >
      <h2 className="text-heading-s text-ink">{title}</h2>
      {approved ? (
        <p className="text-body-m text-ink-muted">{N.approvedBody}</p>
      ) : (
        status.reason && (
          <p className="text-body-m text-ink-muted">
            {N.reason.replace("{reason}", status.reason)}
          </p>
        )
      )}
      <div className="flex flex-wrap gap-2">
        {approved && showOpen && <Button href="/studio">{N.open}</Button>}
        <Button
          variant="secondary"
          onClick={() => {
            markHidden();
            void onSeen();
          }}
        >
          {N.gotIt}
        </Button>
      </div>
    </section>
  );
}
