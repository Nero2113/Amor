"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { DoorRow, MixerAdminActions, ScanResult } from "@/lib/mixers/types";

const D = app.moderation.mixers.door;
const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (o: { formats: string[] }) => Detector;
  }
}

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
  const [token, setToken] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [version, setVersion] = useState(0);
  const [camera, setCamera] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  useEffect(() => {
    let live = true;
    void actions.door(mixerId).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [actions, mixerId, version]);
  useEffect(() => {
    // Only offered where the browser can read QR codes itself.
    queueMicrotask(() => setHasCamera(typeof window !== "undefined" && !!window.BarcodeDetector));
  }, []);
  const scan = async (value: string) => {
    if (!value.trim()) return;
    setResult(await actions.scan(mixerId, value.trim()));
    setToken("");
    setVersion((v) => v + 1);
  };
  const message =
    result &&
    (result.result === "wrong"
      ? D.wrong
      : result.result === "other_mixer"
        ? D.otherMixer.replace("{mixer}", result.mixerName ?? "")
        : result.result === "refused"
          ? D.refused
          : (result.result === "ok" ? D.ok : D.used)
              .replace("{name}", result.firstName ?? "")
              .replace("{class}", result.className ?? ""));
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-heading-l text-ink">{D.title.replace("{mixer}", mixerName)}</h1>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void scan(token);
        }}
      >
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-label-m text-ink">
          {D.token}
          <input
            className={input}
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
        <Button type="submit" variant="gold">
          {D.scan}
        </Button>
        {hasCamera && (
          <Button type="button" variant="secondary" onClick={() => setCamera((c) => !c)}>
            {D.camera}
          </Button>
        )}
      </form>
      {camera && <Camera onCode={(c) => void scan(c)} />}
      <p
        role="status"
        className={cn(
          "min-h-11 rounded-[3px] px-4 py-2 text-label-l",
          !result
            ? "invisible"
            : result.result === "ok"
              ? "bg-[#D9F2DF] text-ink"
              : "bg-[#FFD9CC] text-ink",
        )}
      >
        {message}
      </p>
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
    </div>
  );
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

/** The back camera, read a few times a second with the browser's own QR reader. */
function Camera({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let last = "";
    const Detector = window.BarcodeDetector;
    if (!Detector) return;
    const detector = new Detector({ formats: ["qr_code"] });
    void navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        if (!video.current) return;
        video.current.srcObject = s;
        void video.current.play();
        timer = setInterval(() => {
          if (!video.current) return;
          void detector.detect(video.current).then((codes) => {
            const code = codes[0]?.rawValue;
            if (code && code !== last) {
              last = code;
              onCode(code);
            }
          });
        }, 400);
      })
      .catch(() => {});
    return () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);
  return (
    <video
      ref={video}
      muted
      playsInline
      className="aspect-square w-full max-w-80 rounded-[4px] bg-ink object-cover"
    />
  );
}
