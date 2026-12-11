"use client";

import QRCode from "qrcode";
import { Logo } from "@/components/ui/Logo";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { lagosLabel } from "@/lib/dates/times";
import type { OrgEvent } from "@/lib/organise/types";

const O = app.organise;

/** The check-in link a poster's QR code opens. */
export function checkInUrl(code: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://app.amor.ng";
  return `${base}/check-in?code=${encodeURIComponent(code)}`;
}

/** Design: the door poster, a printed flyer with tape: the event, the code in big letters, a QR. */
export function Poster({ event }: { event: OrgEvent }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(checkInUrl(event.code), {
      type: "svg",
      margin: 1,
      color: { dark: "#2E0A14", light: "#FFFFFF" },
    })
      .then((s) => live && setSvg(s))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [event.code]);
  return (
    <div className="flex flex-col items-center gap-4">
      <article
        data-testid="poster"
        className="poster relative flex w-full max-w-[26rem] flex-col items-center gap-3 rounded-[4px] bg-surface px-6 py-8 text-center shadow-[0_8px_24px_rgba(46,10,20,0.18)]"
      >
        <span
          aria-hidden="true"
          className="absolute -top-3 left-6 h-6 w-20 -rotate-6 bg-highlight/70"
        />
        <span
          aria-hidden="true"
          className="absolute -top-3 right-6 h-6 w-20 rotate-6 bg-highlight/70"
        />
        <p className="text-heading-l">
          <Logo />
        </p>
        <h3 className="text-heading-m text-ink">{O.posterHeading}</h3>
        <p className="text-body-m text-ink">{O.posterBody}</p>
        <p className="font-mono text-[2.75rem] leading-none font-extrabold tracking-[0.2em] text-ink">
          {event.code}
        </p>
        <div
          className="size-40 [&>svg]:size-full"
          role="img"
          aria-label={O.posterScan}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="text-label-s text-ink-muted">{O.posterScan}</p>
        <p className="text-label-m text-ink">
          {event.name} · {event.venue}
        </p>
        <p className="text-body-s text-ink-muted">{lagosLabel(event.startsAt)}</p>
      </article>
      <Button type="button" variant="secondary" onClick={() => window.print()}>
        {O.print}
      </Button>
    </div>
  );
}
