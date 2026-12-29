"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Sheet } from "@/components/discover/Sheet";
import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const F = app.discover.filters;

export type PlusFilters = {
  verifiedOnly: boolean;
  heightMin: number | null;
  heightMax: number | null;
  hasMedia: boolean;
  closeValues: boolean;
};
export const NO_FILTERS: PlusFilters = {
  verifiedOnly: false,
  heightMin: null,
  heightMax: null,
  hasMedia: false,
  closeValues: false,
};

const HEIGHTS = Array.from({ length: 31 }, (_, i) => 54 + i);
const feet = (n: number) => `${Math.floor(n / 12)}'${n % 12}"`;
const count = (f: PlusFilters) =>
  [f.verifiedOnly, f.heightMin !== null || f.heightMax !== null, f.hasMedia, f.closeValues].filter(
    Boolean,
  ).length;

/** Discover's Filters (Amor Plus): verified only, height, has a voice intro or clip, close values.
 *  Free members see them locked, with a way to Plus. */
export function FiltersButton({
  plus,
  initial,
  save,
}: {
  plus: boolean;
  initial: PlusFilters;
  save: (f: PlusFilters) => Promise<{ error?: string }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(initial);
  const [f, setF] = useState(initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const n = plus ? count(saved) : 0;
  const check = (key: "verifiedOnly" | "hasMedia" | "closeValues", label: string) => (
    <label className="flex min-h-11 items-center gap-3 text-body-m text-ink">
      <input
        type="checkbox"
        checked={f[key]}
        disabled={!plus}
        onChange={(e) => setF((x) => ({ ...x, [key]: e.target.checked }))}
        className="size-5 accent-[var(--color-bg-accent)]"
      />
      {label}
    </label>
  );
  const height = (key: "heightMin" | "heightMax", label: string) => (
    <label className="flex flex-1 flex-col gap-1 text-label-s text-ink-muted">
      {label}
      <select
        value={f[key] ?? ""}
        disabled={!plus}
        onChange={(e) =>
          setF((x) => ({ ...x, [key]: e.target.value ? Number(e.target.value) : null }))
        }
        className="min-h-11 rounded-[4px] border border-line bg-surface px-2 text-body-m text-ink"
      >
        <option value="">{F.any}</option>
        {HEIGHTS.map((h) => (
          <option key={h} value={h}>
            {feet(h)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setF(saved);
          setError(undefined);
          setOpen(true);
        }}
      >
        🎚 {F.open}
        {n > 0 && (
          <span className="ml-1 rounded-full bg-accent px-2 text-label-s text-on-accent">{n}</span>
        )}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} label={F.title}>
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-5">
          <div className="pr-12">
            <h2 className="text-heading-s text-ink">{F.title}</h2>
            <p className="text-body-s text-ink-muted">{F.lead}</p>
          </div>
          {!plus && (
            <p className="rounded-[4px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink">
              ✨ {F.plusNote}{" "}
              <Link href="/plus?from=filters" className="text-label-m text-ink-brand underline">
                {F.unlock}
              </Link>
            </p>
          )}
          {/* "Verified only" returns once NIN checks are live: nobody is verified yet. */}
          <div className="flex gap-3">
            {height("heightMin", F.heightMin)}
            {height("heightMax", F.heightMax)}
          </div>
          {check("hasMedia", F.media)}
          {check("closeValues", F.values)}
          {error && (
            <p role="alert" className="text-body-s text-danger">
              {error}
            </p>
          )}
          {plus && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setError(undefined);
                void save(f)
                  .then((r) => {
                    if (r.error) return setError(r.error);
                    setSaved(f);
                    setOpen(false);
                    router.refresh();
                  })
                  .catch(() => setError(F.failed))
                  .finally(() => setBusy(false));
              }}
            >
              {F.save}
            </Button>
          )}
        </div>
      </Sheet>
    </>
  );
}
