"use client";

import { useState } from "react";
import { FormError } from "@/components/onboarding/SubmitButton";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Application } from "@/lib/organise/types";

const O = app.organise;
const input = "min-h-11 rounded-md border border-line bg-app px-3 text-body-m";

/** The organiser application (also shown again after a decline). */
export function ApplyForm({
  note,
  canApply,
  onApply,
}: {
  note?: string;
  canApply: boolean;
  onApply: (a: Application) => Promise<{ ok?: true; error?: string }>;
}) {
  const [a, setA] = useState<Application>({
    name: "",
    organisation: "",
    phone: "",
    link: "https://",
    note: "",
  });
  const [error, setError] = useState<string>();
  const field = (k: keyof Application, label: string, hint?: string) => (
    <label className="flex flex-col gap-1 text-label-m text-ink">
      {label}
      {k === "note" ? (
        <textarea
          className={cn(input, "py-2")}
          rows={3}
          maxLength={300}
          value={a[k]}
          onChange={(e) => setA((x) => ({ ...x, [k]: e.target.value }))}
        />
      ) : (
        <input
          className={input}
          value={a[k]}
          type={k === "phone" ? "tel" : k === "link" ? "url" : "text"}
          onChange={(e) => setA((x) => ({ ...x, [k]: e.target.value }))}
        />
      )}
      {hint && <span className="text-body-s text-ink-muted">{hint}</span>}
    </label>
  );
  return (
    <form
      className="flex max-w-[36rem] flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(undefined);
        void onApply(a).then((r) => r.error && setError(r.error));
      }}
    >
      <h1 className="text-heading-l text-ink">{O.applyTitle}</h1>
      <p className="text-body-m text-ink-muted">{O.applyLead}</p>
      {note && <p className="rounded-[3px] bg-[#FFE7B8] px-3 py-2 text-body-s text-ink">{note}</p>}
      {canApply && (
        <>
          {field("name", O.fields.name)}
          {field("organisation", O.fields.organisation)}
          {field("phone", O.fields.phone)}
          {field("link", O.fields.link, O.fields.linkHint)}
          {field("note", O.fields.note)}
          <FormError message={error} />
          <Button type="submit" className="self-start">
            {O.apply}
          </Button>
        </>
      )}
    </form>
  );
}
