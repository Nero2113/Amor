"use client";

import { useEffect, useState } from "react";
import { ProfileScrapbook, type ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { profileAction } from "@/lib/discover/actions";
import type { DeckCard } from "@/lib/discover/deck";
import { Sheet } from "./Sheet";

const D = app.discover.deck;
const fill = (s: string, name: string) => s.replace("{name}", name);

/** Tap a card: their whole scrapbook (all photos full screen, prompts, voice intro), with
 *  Pass / Like with a note / Like at the bottom. Closing returns to the same card. */
export function ProfileSheet({
  card,
  busy,
  onClose,
  onDecide,
  onNote,
}: {
  card: DeckCard | null;
  busy: boolean;
  onClose: () => void;
  onDecide: (dir: "like" | "pass") => void;
  onNote: () => void;
}) {
  const [profile, setProfile] = useState<ScrapbookProfile | null | undefined>(undefined);
  const id = card?.id;
  useEffect(() => {
    if (!id) return;
    let live = true;
    profileAction(id).then((p) => live && setProfile(p));
    return () => {
      live = false;
      setProfile(undefined);
    };
  }, [id]);
  return (
    <Sheet open={!!card} onClose={onClose} label={card ? fill(D.openProfile, card.name) : ""}>
      <div className="overflow-y-auto px-4 pt-12 pb-4 sm:px-6" data-testid="profile-sheet">
        {profile === undefined ? (
          <p role="status" className="py-10 text-center text-body-m text-ink-muted">
            {D.profileLoading}
          </p>
        ) : profile === null ? (
          <p role="alert" className="py-10 text-center text-body-m text-ink-muted">
            {D.profileGone}
          </p>
        ) : (
          <ProfileScrapbook profile={profile} viewer="other" />
        )}
      </div>
      {card && (
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-dashed border-line bg-surface/90 px-4 py-3">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => onDecide("pass")}
          >
            <span aria-hidden="true">✕</span> {D.pass}
          </Button>
          <Button type="button" variant="gold" disabled={busy} onClick={onNote}>
            <span aria-hidden="true">✎</span> {D.likeNote}
          </Button>
          <Button type="button" disabled={busy} onClick={() => onDecide("like")}>
            <span aria-hidden="true">♥</span> {D.like}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
