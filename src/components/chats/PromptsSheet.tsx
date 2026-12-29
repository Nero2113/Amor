"use client";

import { Sheet } from "@/components/discover/Sheet";
import app from "@/content/app.json";
import type { PromptQuote } from "@/lib/chats/types";

const PR = app.chats.prompts;

/** Their prompts, to answer one in the chat (it's quoted above your message). */
export function PromptsSheet({
  open,
  name,
  prompts,
  onPick,
  onClose,
}: {
  open: boolean;
  name: string;
  prompts: PromptQuote[];
  onPick: (p: PromptQuote) => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={PR.title.replace("{name}", name)}>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-5">
        <div className="pr-12">
          <h2 className="text-heading-s text-ink">{PR.title.replace("{name}", name)}</h2>
          <p className="text-body-s text-ink-muted">{PR.lead}</p>
        </div>
        <ul className="flex flex-col gap-3">
          {prompts.map((p, i) => (
            <li key={p.question}>
              <PromptNote prompt={p} tilt={i} onReply={() => onPick(p)} />
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}

/** One of their prompts as a sticky note with a Reply button. */
export function PromptNote({
  prompt,
  tilt,
  onReply,
}: {
  prompt: PromptQuote;
  tilt: number;
  onReply: () => void;
}) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-[3px] px-4 py-3 shadow-[0_3px_10px_rgba(46,10,20,0.12)] ${tilt % 2 ? "rotate-[0.6deg] bg-[#FFD9CC]" : "-rotate-[0.6deg] bg-[#FFE7B8]"}`}
    >
      <p className="text-label-s text-ink-muted">{prompt.question}</p>
      <p className="text-label-m text-ink">{prompt.answer}</p>
      <button
        type="button"
        onClick={onReply}
        aria-label={PR.reply.replace("{question}", prompt.question)}
        className="self-end rounded-full bg-surface px-4 py-2 text-label-s text-ink-brand shadow-[0_1px_4px_rgba(46,10,20,0.15)] hover:bg-app focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        💬 {app.chats.reply}
      </button>
    </div>
  );
}
