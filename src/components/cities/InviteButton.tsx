"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const W = app.cities.waiting;

/** Share Amor with friends in the same city (the phone's share sheet, or copy the link). */
export function InviteButton({ city }: { city: string }) {
  const [note, setNote] = useState<string>();
  async function invite() {
    const url = process.env.NEXT_PUBLIC_SITE_URL ?? location.origin;
    const text = W.inviteText.replace("{city}", city).replace("{url}", url);
    try {
      if (navigator.share) return void (await navigator.share({ text }));
      await navigator.clipboard.writeText(text);
      setNote(W.copied);
    } catch {
      // closed the share sheet: nothing to do
    }
  }
  return (
    <>
      <Button type="button" variant="ghost" onClick={invite}>
        {W.invite.replace("{city}", city)}
      </Button>
      {note && (
        <p role="status" className="w-full text-body-s text-ink-muted">
          {note}
        </p>
      )}
    </>
  );
}
