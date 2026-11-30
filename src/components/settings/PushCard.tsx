"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { removePushSubscription, savePushSubscription } from "@/lib/push/actions";

const P = app.settings.push;
type State = "loading" | "unsupported" | "blocked" | "off" | "on" | "notReady";

const key = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Turn web push on or off for this device (the switches below choose which kinds). */
export function PushCard() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string>();
  useEffect(() => {
    void (async () => {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      )
        return setState("unsupported");
      if (!key()) return setState("notReady");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    setError(undefined);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key()),
      });
      const r = await savePushSubscription(sub.toJSON());
      if (!r.ok) throw new Error("not saved");
      setState("on");
    } catch {
      setError(P.failed);
    }
  }
  async function turnOff() {
    setError(undefined);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setError(P.failed);
    }
  }

  return (
    <section
      aria-labelledby="push-title"
      data-testid="push-card"
      className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
    >
      <h2 id="push-title" className="text-heading-s text-ink">
        {P.title}
      </h2>
      <p className="text-body-s text-ink-muted">{P.body}</p>
      <p role="status" className="text-body-s text-ink">
        {state === "on"
          ? P.on
          : state === "blocked"
            ? P.blocked
            : state === "unsupported"
              ? P.unsupported
              : state === "notReady"
                ? P.notReady
                : ""}
      </p>
      {state === "off" && (
        <Button type="button" onClick={() => void turnOn()} className="self-start">
          {P.turnOn}
        </Button>
      )}
      {state === "on" && (
        <Button type="button" variant="ghost" onClick={() => void turnOff()} className="self-start">
          {P.turnOff}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-body-s text-danger">
          {error}
        </p>
      )}
      <p className="text-label-s text-ink-muted">{P.iphone}</p>
    </section>
  );
}
