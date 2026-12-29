"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";

const L = app.likes;

/** "Likes you" and "Sent", as two tabs at the top of the Likes page. */
export function LikesTabs({ you, sent }: { you: ReactNode; sent: ReactNode }) {
  const [tab, setTab] = useState<"you" | "sent">("you");
  const tabs = [
    ["you", L.tabYou],
    ["sent", L.tabSent],
  ] as const;
  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label={L.title}
        className="flex w-fit gap-1 rounded-full bg-surface p-1 shadow-[0_2px_6px_rgba(46,10,20,0.1)]"
      >
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`likes-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`likes-panel-${key}`}
            onClick={() => setTab(key)}
            className={cn(
              "min-h-11 rounded-full px-5 text-label-m transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
              tab === key ? "bg-brand text-on-brand" : "text-ink-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="likes-panel-you"
        aria-labelledby="likes-tab-you"
        hidden={tab !== "you"}
      >
        {you}
      </div>
      <div
        role="tabpanel"
        id="likes-panel-sent"
        aria-labelledby="likes-tab-sent"
        hidden={tab !== "sent"}
        className="flex flex-col gap-3"
      >
        <p className="text-body-m text-ink-muted">{L.sentLead}</p>
        {sent}
      </div>
    </div>
  );
}
