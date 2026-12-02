"use client";

import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const D = app.discover.deck;
const fill = (s: string, name: string) => s.replace("{name}", name);

/** Pass, Rewind, Super Like and Like as taped buttons under the deck. */
export function SwipeControls({
  name,
  busy,
  onPass,
  onLike,
  onSuper,
  onRewind,
}: {
  name?: string;
  busy: boolean;
  onPass: () => void;
  onLike: () => void;
  onSuper: () => void;
  onRewind: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-4">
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
        variant="gold"
        size="lg"
        className="px-4"
        onClick={onSuper}
        disabled={busy || !name}
        aria-label={name ? fill(D.superLikeName, name) : D.superLike}
        title={D.superLike}
      >
        <span aria-hidden="true">⭐</span>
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
