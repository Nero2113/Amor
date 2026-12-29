import Link from "next/link";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const ED = app.profile.editor;

/** Little tape colours, so the list reads like scrapbook tabs rather than a settings menu. */
const TAPE = [
  "bg-[#FFD9CC]",
  "bg-[#FFE7B8]",
  "bg-[#E4F0D8]",
  "bg-[#DCE8F5]",
  "bg-[#F3DDF0]",
  "bg-[#FFD9CC]",
];
const KEYS = ["photos", "prompts", "voice", "traits", "values", "tastes"] as const;

export function EditSections({
  uid,
  photos,
  voice,
}: {
  uid: string;
  /** How many photos and clips are on the board. */
  photos: number;
  voice: boolean;
}) {
  const status: Partial<Record<(typeof KEYS)[number], string>> = {
    photos: ED.status.photos.replace("{n}", String(photos)),
    voice: voice ? ED.status.voice : ED.status.noVoice,
  };
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        {KEYS.map((key, i) => {
          const s = ED.sections[key];
          return (
            <li key={key}>
              <Link
                href={`/profile/${key}`}
                className="group relative flex min-h-24 items-center gap-3 rounded-[4px] bg-surface p-4 pt-5 shadow-[0_2px_8px_rgba(46,10,20,0.1)] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(46,10,20,0.16)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -top-2 left-4 h-4 w-12 -rotate-3 ${TAPE[i]}`}
                />
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-heading-s text-ink">{s.title}</span>
                  <span className="text-body-s text-ink-muted">{s.body}</span>
                  {status[key] && (
                    <span className="text-label-s text-ink-brand">{status[key]}</span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className="text-heading-m text-ink-muted group-hover:text-ink-brand"
                >
                  ›
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button href={`/people/${uid}`} variant="secondary">
          {ED.preview}
        </Button>
        <Link
          href="/settings#move-city"
          className="text-body-s text-ink-muted underline underline-offset-4 hover:text-ink-brand"
        >
          {ED.city}
        </Link>
      </div>
    </>
  );
}
