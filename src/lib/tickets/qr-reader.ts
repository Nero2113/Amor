/** Reading a ticket's QR from the camera, in the browser only. */

/** Longest side of the frame handed to the JavaScript decoder: plenty for a ticket, quick on a phone. */
const MAX_SIDE = 640;

export type QrReader = (video: HTMLVideoElement) => Promise<string | null>;

export const canScanWithCamera = (nav: Navigator) => !!nav.mediaDevices?.getUserMedia;

/** The browser's own QR reader where it has one; otherwise (iPhone) jsQR, downloaded only then. */
export async function qrReader(win: Window): Promise<QrReader> {
  if (win.BarcodeDetector) {
    const detector = new win.BarcodeDetector({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  return async (video) => {
    const { videoWidth: w, videoHeight: h } = video;
    if (!w || !h) return null; // no frame yet
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(frame.data, frame.width, frame.height)?.data || null;
  };
}

declare global {
  interface Window {
    BarcodeDetector?: new (o: { formats: string[] }) => {
      detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
    };
  }
}
