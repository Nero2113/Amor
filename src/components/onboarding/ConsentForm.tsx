"use client";

import { useActionState } from "react";
import { siteUrl } from "@/lib/site/urls";
import app from "@/content/app.json";
import { acceptConsent } from "@/lib/onboarding/actions";
import { FormError, SubmitButton } from "./SubmitButton";

const C = app.onboarding.steps.consent;

/** Step 1: an index card of promises; ticking a box draws a coral tick. */
export function ConsentForm() {
  const [state, action] = useActionState(acceptConsent, {});
  return (
    <form action={action} className="flex flex-1 flex-col gap-5">
      <fieldset
        data-testid="promise-card"
        className="relative -rotate-1 animate-drop-in rounded-sm bg-surface bg-[repeating-linear-gradient(transparent_0_27px,#F3DDD5_27px_28px)] bg-[length:100%_28px] bg-[position:0_44px] px-4 pt-4 pb-5 shadow-[0_4px_12px_rgba(46,10,20,0.14)] before:absolute before:-top-2.5 before:left-1/2 before:h-4 before:w-14 before:-translate-x-1/2 before:-rotate-3 before:bg-highlight/80 before:content-['']"
      >
        <legend className="float-left mb-2 text-heading-s text-ink-brand">{C.card}</legend>
        <div className="clear-both flex flex-col">
          {C.items.map((item) => (
            <label
              key={item}
              className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5 text-body-m"
            >
              <input type="checkbox" name="agree" value={item} className="peer sr-only" />
              <span
                aria-hidden="true"
                className="grid size-7 shrink-0 -rotate-3 place-items-center rounded-[5px_7px_5px_6px] border-[2.5px] border-ink bg-surface peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-checked:[&_path]:[stroke-dashoffset:0]"
              >
                <svg viewBox="0 0 20 20" className="size-5" fill="none">
                  <path
                    d="M4 10.5l4 4 8-9"
                    pathLength={1}
                    stroke="var(--color-bg-accent)"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="transition-[stroke-dashoffset] duration-300 [stroke-dasharray:1] [stroke-dashoffset:1]"
                  />
                </svg>
              </span>
              <span>{item}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-body-s">
        {[
          [C.readTerms, "/terms"],
          [C.readPrivacy, "/privacy"],
        ].map(([label, path]) => (
          <a
            key={path}
            href={siteUrl(path)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-ink-brand underline underline-offset-2"
          >
            {label} ↗<span className="sr-only"> {C.newTab}</span>
          </a>
        ))}
      </p>
      <FormError message={state.error} />
      <div className="flex-1" />
      <SubmitButton>{C.cta}</SubmitButton>
    </form>
  );
}
