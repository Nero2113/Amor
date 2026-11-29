"use client";

import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const D = app.discover.deck;
const fill = (s: string, name: string) => s.replace("{name}", name);

/** Pass, Rewind and Like as taped buttons under the deck. */
export function SwipeControls({
  name,
  busy,
  onPass,
  onLike,
  onRewind,
}: {
  name?: string;
  busy: boolean;
  onPass: () => void;
  onLike: () => void;
  onRewind: () => void;
}) {
  return (
    <div className="flex items-center justify-center gap-4">
      <Button
        type="button"
        variant="secondary"
        size="lg"
        onClick={onPass}
        disabled={busy || !name}
        aria-label={name ? fill(D.passName, name) : D.pass}
      >
        <span aria-hidden="true">✕</span> {D.pass}
      </Button>
      <Button type="button" variant="ghost" onClick={onRewind} disabled={busy}>
        <span aria-hidden="true">↺</span> {D.rewind}
      </Button>
      <Button
        type="button"
        size="lg"
        onClick={onLike}
        disabled={busy || !name}
        aria-label={name ? fill(D.likeName, name) : D.like}
      >
        <span aria-hidden="true">♥</span> {D.like}
      </Button>
    </div>
  );
}
