"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { canScanWithCamera, qrReader } from "@/lib/tickets/qr-reader";

/** `retry`: the check didn't happen, so the camera may read the same code again. */
export type ScanOutcome = { ok: boolean; message: string; retry?: boolean };

/** Type a ticket's code or point the camera at its QR, and hear what happened. Mixers and organiser events. */
export function TicketScanner({
  title,
  labels,
  scan,
  failed,
  children,
}: {
  title: string;
  labels: { token: string; scan: string; camera: string; cameraFailed: string };
  scan: (token: string) => Promise<ScanOutcome>;
  /** Shown when the scan itself throws (e.g. no connection). */
  failed: string;
  /** Under the result: the door list, a note. */
  children?: ReactNode;
}) {
  const [token, setToken] = useState("");
  const [result, setResult] = useState<ScanOutcome | null>(null);
  const [camera, setCamera] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  useEffect(() => {
    queueMicrotask(() => setHasCamera(canScanWithCamera(navigator)));
  }, []);
  const check = async (value: string) => {
    if (!value.trim()) return true;
    const outcome = await scan(value.trim()).catch(() => ({
      ok: false,
      message: failed,
      retry: true,
    }));
    setResult(outcome);
    if (!outcome.retry) setToken("");
    return !outcome.retry;
  };
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-heading-l break-words text-ink">{title}</h1>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void check(token);
        }}
      >
        <label className="flex min-w-56 flex-1 flex-col gap-1 text-label-m text-ink">
          {labels.token}
          <input
            className="min-h-11 rounded-md border border-line bg-app px-3 text-body-m"
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
        <Button type="submit" variant="gold">
          {labels.scan}
        </Button>
        {hasCamera && (
          <Button type="button" variant="secondary" onClick={() => setCamera((c) => !c)}>
            {labels.camera}
          </Button>
        )}
      </form>
      {camera && <Camera onCode={check} failed={labels.cameraFailed} />}
      <p
        role="status"
        className={cn(
          "min-h-11 rounded-[3px] px-4 py-2 text-label-l",
          !result ? "invisible" : result.ok ? "bg-[#D9F2DF] text-ink" : "bg-[#FFD9CC] text-ink",
        )}
      >
        {result?.message}
      </p>
      {children}
    </div>
  );
}

/** The back camera, read a few times a second (see qrReader). If it won't start (refused, none, in use), says so. */
function Camera({
  onCode,
  failed,
}: {
  onCode: (code: string) => Promise<boolean>;
  failed: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [broken, setBroken] = useState(false);
  // Kept in a ref so the camera isn't restarted (and the code in view read again) after every scan.
  const handler = useRef(onCode);
  useEffect(() => {
    handler.current = onCode;
  });
  useEffect(() => {
    let live = true;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = "";
    const start = async () => {
      const read = await qrReader(window);
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const el = video.current;
      // Switched off while the permission prompt was up.
      if (!live || !el) return stream.getTracks().forEach((t) => t.stop());
      el.srcObject = stream;
      void el.play();
      const look = async () => {
        const code = await read(el).catch(() => null);
        if (!live) return;
        if (code && code !== last) {
          last = code;
          void handler.current(code).then((done) => {
            if (!done) last = "";
          });
        }
        timer = setTimeout(() => void look(), 400);
      };
      timer = setTimeout(() => void look(), 400);
    };
    void start().catch(() => {
      if (live) setBroken(true);
    });
    return () => {
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  if (broken) {
    return (
      <p role="alert" className="rounded-[3px] bg-[#FFD9CC] px-4 py-2 text-label-l text-ink">
        {failed}
      </p>
    );
  }
  return (
    <video
      ref={video}
      muted
      playsInline
      className="aspect-square w-full max-w-80 rounded-[4px] bg-ink object-cover"
    />
  );
}
