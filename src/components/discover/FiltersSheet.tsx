"use client";

import { useActionState, useId, useState } from "react";
import { cityText } from "@/lib/cities/copy";
import { FormError, SubmitButton } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import app from "@/content/app.json";
import { saveDiscoveryPrefs } from "@/lib/discover/actions";
import type { DiscoveryPrefs } from "@/lib/discover/prefs";

const F = app.discover.filters;

/** The deck's filters, on a taped index card that unfolds under the "Filters" button. */
export function FiltersSheet({ prefs, city = "Lagos" }: { prefs: DiscoveryPrefs; city?: string }) {
  const [open, setOpen] = useState(false);
  const [state, save] = useActionState(saveDiscoveryPrefs, {});
  const panel = useId();
  return (
    <div className="relative">
      <Button
        type="button"
        variant="secondary"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
      >
        {F.open}
      </Button>
      {open && (
        <form
          id={panel}
          action={save}
          className="absolute top-full right-0 z-30 mt-3 flex w-[min(20rem,calc(100vw-2rem))] rotate-[0.8deg] animate-stick-on flex-col gap-3 rounded-[4px] bg-surface px-5 pt-6 pb-5 shadow-[0_6px_18px_rgba(46,10,20,0.2)] before:absolute before:-top-2.5 before:left-6 before:h-5 before:w-14 before:-rotate-[4deg] before:bg-highlight/80 before:content-['']"
        >
          <p className="text-heading-s text-ink">{F.age}</p>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={F.from}
              name="ageMin"
              type="number"
              inputMode="numeric"
              min={18}
              max={99}
              defaultValue={prefs.ageMin}
            />
            <Input
              label={F.to}
              name="ageMax"
              type="number"
              inputMode="numeric"
              min={18}
              max={99}
              defaultValue={prefs.ageMax}
            />
          </div>
          <p className="text-body-s text-ink-muted">{cityText(F.closeness, city)}</p>
          <FormError message={state.error} />
          {state.saved && (
            <p role="status" className="text-label-s text-ink-brand">
              {F.saved}
            </p>
          )}
          <SubmitButton>{F.save}</SubmitButton>
        </form>
      )}
    </div>
  );
}
