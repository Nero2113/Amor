"use client";

import { useMemo } from "react";
import { PushPrompt, type PushPromptActions } from "@/components/ui/PushPrompt";

/** The card with on-screen stand-ins: "Allow" succeeds without asking the browser. */
export function SamplePushPrompt({ iphone }: { iphone: boolean }) {
  const actions = useMemo<PushPromptActions>(
    () => ({
      state: async () => (iphone ? "iphone" : "off"),
      turnOn: async () => "on",
    }),
    [iphone],
  );
  return <PushPrompt actions={actions} />;
}
