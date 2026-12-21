"use client";

import { TraitsForm } from "@/components/traits/TraitsForm";
import { SAMPLE_TASTES } from "@/lib/tastes/sample";
import { EMPTY_TYPE } from "@/lib/traits/lists";

/** Design preview: choosing works, saving is on-screen only. */
export function SampleTraits({ done }: { done: string }) {
  return (
    <TraitsForm
      initial={{ about: { personality: [] }, type: EMPTY_TYPE }}
      tastes={SAMPLE_TASTES}
      save={async () => ({ saved: true })}
      done={done}
    />
  );
}
