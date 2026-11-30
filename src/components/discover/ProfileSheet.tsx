"use client";

import { useEffect, useState } from "react";
import { FullProfile } from "@/components/profile/FullProfile";
import { SafetyButton } from "@/components/safety/SafetyButton";
import type { ScrapbookProfile } from "@/components/profile/ProfileScrapbook";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { profileAction } from "@/lib/discover/actions";
import type { DeckCard } from "@/lib/discover/deck";
import { Sheet } from "./Sheet";

const D = app.discover.deck;
const fill = (s: string, name: string) => s.replace("{name}", name);

/** Tap a card: their full profile (every photo big, loves and can't-stands, prompts, voice),
 *  with Pass / Like with a note / Super Like / Like pinned at the bottom. Closing returns to the same card. */
export function ProfileSheet({
  card,
  busy,
  onClose,
  onDecide,
  onNote,
  load = profileAction,
  onBlocked,
}: {
  card: DeckCard | null;
  busy: boolean;
  onClose: () => void;
  onDecide: (dir: "like" | "pass" | "super") => void;
  onNote: () => void;
  /** Where the profile comes from (design previews pass sample people). */
  load?: (id: string) => Promise<ScrapbookProfile | null>;
  /** Blocked from inside the sheet: the card should go. */
  onBlocked?: () => void;
}) {
  const [profile, setProfile] = useState<ScrapbookProfile | null | undefined>(undefined);
  const id = card?.id;
  useEffect(() => {
    if (!id) return;
    let live = true;
    load(id).then((p) => live && setProfile(p));
    return () => {
      live = false;
      setProfile(undefined);
    };
  }, [id, load]);
  return (
    <Sheet wide open={!!card} onClose={onClose} label={card ? fill(D.openProfile, card.name) : ""}>
      <div
        className="min-h-0 flex-1 overflow-y-auto px-4 pt-14 pb-6 sm:px-8"
        data-testid="profile-sheet"
      >
        {profile === undefined ? (
          <p role="status" className="py-10 text-center text-body-m text-ink-muted">
            {D.profileLoading}
          </p>
        ) : profile === null ? (
          <p role="alert" className="py-10 text-center text-body-m text-ink-muted">
            {D.profileGone}
          </p>
        ) : (
          <>
            <FullProfile
              profile={profile}
              place={card?.place}
              compat={card ? { percent: card.compat ?? null, why: card.why ?? [] } : undefined}
            />
            {card && (
              <div className="pt-6 text-center">
                <SafetyButton person={{ id: card.id, name: card.name }} onBlocked={onBlocked} />
              </div>
            )}
          </>
        )}
      </div>
      {card && (
        <div className="flex items-center justify-center gap-2 border-t border-dashed border-line bg-surface/90 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-3">
          <Button
            type="button"
            variant="secondary"
            className="max-sm:px-4"
            disabled={busy}
            onClick={() => onDecide("pass")}
          >
            <span aria-hidden="true">✕</span> {D.pass}
          </Button>
          <Button
            type="button"
            variant="gold"
            className="max-sm:px-4"
            aria-label={D.likeNote}
            disabled={busy}
            onClick={onNote}
          >
            <span aria-hidden="true">✎</span>
            <span className="sm:hidden">{D.noteShort}</span>
            <span className="max-sm:hidden">{D.likeNote}</span>
          </Button>
          <Button
            type="button"
            variant="gold"
            className="max-sm:px-3"
            aria-label={D.superLike}
            disabled={busy}
            onClick={() => onDecide("super")}
          >
            <span aria-hidden="true">⭐</span>
            <span className="max-sm:hidden">{D.superLike}</span>
          </Button>
          <Button
            type="button"
            className="max-sm:px-4"
            disabled={busy}
            onClick={() => onDecide("like")}
          >
            <span aria-hidden="true">♥</span> {D.like}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
