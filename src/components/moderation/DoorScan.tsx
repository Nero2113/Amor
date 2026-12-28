"use client";

import { useEffect, useId, useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import type { DoorRow, MixerAdminActions, ScanResult } from "@/lib/mixers/types";
import { TicketScanner } from "./TicketScanner";

const D = app.moderation.mixers.door;
const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m";

/** Design: the door (staff). Scan or type a ticket's code; the list of holders with who sits together. */
export function DoorScan({
  mixerId,
  mixerName,
  actions,
}: {
  mixerId: string;
  mixerName: string;
  actions: Pick<MixerAdminActions, "door" | "scan" | "removeTicket">;
}) {
  const [rows, setRows] = useState<DoorRow[]>([]);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    void actions.door(mixerId).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [actions, mixerId, version]);
  const scan = async (token: string) => {
    const r = await actions.scan(mixerId, token);
    setVersion((v) => v + 1);
    return { ok: r.result === "ok", message: scanMessage(r) };
  };
  return (
    <TicketScanner
      title={D.title.replace("{mixer}", mixerName)}
      labels={D}
      scan={scan}
      failed={app.studio.door.failed}
    >
      <section aria-labelledby="door-list" className="flex flex-col gap-2">
        <h2 id="door-list" className="text-heading-m text-ink">
          {D.list}
        </h2>
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <DoorItem
              key={r.ticketId}
              row={r}
              onRemove={async (reason) => {
                const res = await actions.removeTicket(r.ticketId, reason);
                if (!res.error) setRows((all) => all.filter((x) => x.ticketId !== r.ticketId));
                return res;
              }}
            />
          ))}
        </ul>
      </section>
    </TicketScanner>
  );
}

function scanMessage(result: ScanResult) {
  if (result.result === "wrong") return D.wrong;
  if (result.result === "other_mixer")
    return D.otherMixer.replace("{mixer}", result.mixerName ?? "");
  if (result.result === "refused") return D.refused;
  return (result.result === "ok" ? D.ok : D.used)
    .replace("{name}", result.firstName ?? "")
    .replace("{class}", result.className ?? "");
}

function DoorItem({
  row,
  onRemove,
}: {
  row: DoorRow;
  onRemove: (reason: string) => Promise<{ error?: string }>;
}) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  return (
    <li
      data-testid="door-row"
      className="flex flex-col gap-2 rounded-[4px] bg-surface p-3 shadow-[0_1px_4px_rgba(46,10,20,0.1)]"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-32 flex-1 text-label-l text-ink">
          {row.firstName} <span className="text-body-s text-ink-muted">· {row.className}</span>
        </p>
        <p className="text-body-s text-ink">{row.scannedAt ? D.scanned : D.notYet}</p>
        {row.seatWith && (
          <p className="text-body-s text-ink-brand">
            {D.seatWith.replace("{names}", row.seatWith)}
          </p>
        )}
        <Button type="button" variant="ghost" onClick={() => setAsking(true)}>
          {D.remove}
        </Button>
      </div>
      {asking && (
        <div className="flex flex-col gap-2 rounded-[4px] bg-[#FFD9CC] p-3">
          <p className="text-body-s text-ink">{D.removeNote}</p>
          <label htmlFor={`${id}-r`} className="text-label-m text-ink">
            {D.removeReason}
          </label>
          <input
            id={`${id}-r`}
            className={input}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <FormError message={error} />
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            disabled={!reason.trim()}
            onClick={() => void onRemove(reason).then((r) => r.error && setError(r.error))}
          >
            {D.removeConfirm}
          </Button>
        </div>
      )}
    </li>
  );
}
