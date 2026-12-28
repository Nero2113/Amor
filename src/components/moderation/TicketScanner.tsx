"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (o: { formats: string[] }) => Detector;
  }
}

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
  labels: { token: string; scan: string; camera: string };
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
    // Only offered where the browser can read QR codes itself.
    queueMicrotask(() => setHasCamera(typeof window !== "undefined" && !!window.BarcodeDetector));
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
      {camera && <Camera onCode={check} />}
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

/** The back camera, read a few times a second with the browser's own QR reader. */
function Camera({ onCode }: { onCode: (code: string) => Promise<boolean> }) {
  const video = useRef<HTMLVideoElement>(null);
  // Kept in a ref so the camera isn't restarted (and the code in view read again) after every scan.
  const handler = useRef(onCode);
  useEffect(() => {
    handler.current = onCode;
  });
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
              void handler.current(code).then((done) => {
                if (!done) last = "";
              });
            }
          });
        }, 400);
      })
      .catch(() => {});
    return () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return (
    <video
      ref={video}
      muted
      playsInline
      className="aspect-square w-full max-w-80 rounded-[4px] bg-ink object-cover"
    />
  );
}
