"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** A QR code drawn as SVG in the browser (the ticket's personal code, scanned at the door). */
export function Qr({
  value,
  label,
  className,
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(value, { type: "svg", margin: 1, color: { dark: "#2E0A14", light: "#FFFFFF" } })
      .then((s) => live && setSvg(s))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [value]);
  return (
    <div
      role="img"
      aria-label={label}
      className={className}
      // The SVG comes from the qrcode library, made from our own token: no outside markup.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
