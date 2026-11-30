"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";
import { unblockAction } from "@/lib/safety/actions";
import { Card } from "./SettingsCards";

const S = app.safety;

/** People you've blocked, each with Unblock (the match and chat don't come back). */
export function BlockedCard({
  people,
  index,
  unblock = unblockAction,
}: {
  people: { id: string; name: string }[];
  index: number;
  unblock?: (id: string) => Promise<{ ok: boolean }>;
}) {
  const [list, setList] = useState(people);
  const [error, setError] = useState<string>();
  return (
    <Card title={S.blockedTitle} index={index}>
      <p className="mb-3 text-body-s text-ink-muted">{S.blockedBody}</p>
      {list.length === 0 ? (
        <p className="text-body-s text-ink">{S.noneBlocked}</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={S.blockedTitle}>
          {list.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3">
              <span className="text-body-m text-ink">{p.name}</span>
              <Button
                type="button"
                variant="ghost"
                onClick={async () => {
                  setError(undefined);
                  const r = await unblock(p.id).catch(() => ({ ok: false }));
                  if (r.ok) setList((l) => l.filter((x) => x.id !== p.id));
                  else setError(S.failed);
                }}
              >
                {S.unblock.replace("{name}", p.name)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-body-s text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
