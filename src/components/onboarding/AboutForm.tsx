"use client";

import { useActionState, useState } from "react";
import app from "@/content/app.json";
import { saveAbout } from "@/lib/onboarding/actions";
import { FormError, SubmitButton } from "./SubmitButton";

const A = app.onboarding.steps.about;

/** A choice shown as a sticker; picking one tapes it down. Real radio buttons underneath. */
export function Stickers({
  name,
  legend,
  options,
  defaultValue,
  error,
}: {
  name: string;
  legend: string;
  options: [string, string][];
  defaultValue?: string;
  error?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-label-s text-ink-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map(([value, label]) => (
          <label key={value} className="relative cursor-pointer">
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={defaultValue === value}
              className="peer sr-only"
            />
            <span className="relative inline-flex min-h-11 items-center rounded-full border-2 border-dashed border-line-strong bg-surface/70 px-4 text-label-m text-ink transition-transform duration-200 peer-checked:-rotate-3 peer-checked:scale-105 peer-checked:border-solid peer-checked:border-brand peer-checked:bg-brand peer-checked:text-on-brand peer-checked:before:absolute peer-checked:before:-top-2 peer-checked:before:left-1/2 peer-checked:before:h-3 peer-checked:before:w-7 peer-checked:before:-translate-x-1/2 peer-checked:before:-rotate-6 peer-checked:before:bg-highlight/90 peer-checked:before:content-[''] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {label}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="text-body-s text-danger">{error}</p>}
    </fieldset>
  );
}

const ageFrom = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const t = new Date();
  let a = t.getUTCFullYear() - d.getUTCFullYear();
  if (
    t.getUTCMonth() < d.getUTCMonth() ||
    (t.getUTCMonth() === d.getUTCMonth() && t.getUTCDate() < d.getUTCDate())
  )
    a--;
  return a >= 0 && a < 130 ? a : null;
};

/** Step 2: a "HELLO my name is" name tag, birthday on a ticket stub, and stickers. */
export function AboutForm({
  initial,
}: {
  initial?: { firstName: string; dob: string; gender: string; interestedIn: string };
}) {
  const [state, action] = useActionState(saveAbout, {});
  const [dob, setDob] = useState(initial?.dob ?? "");
  const age = dob ? ageFrom(dob) : null;
  const e = state.errors ?? {};
  // After a failed attempt React clears the form; refill it from what was sent.
  const v = state.values
    ? {
        firstName: state.values.firstName ?? "",
        gender: state.values.gender ?? "",
        interestedIn: state.values.interestedIn ?? "",
      }
    : initial;
  return (
    <form
      key={JSON.stringify(state.values ?? {})}
      action={action}
      className="flex flex-1 flex-col gap-5"
      noValidate
    >
      <div className="rotate-[1.5deg] animate-drop-in overflow-hidden rounded-[10px] bg-surface shadow-[0_4px_12px_rgba(46,10,20,0.16)]">
        <div className="bg-accent px-3 pt-1.5 pb-2 text-center leading-tight text-on-accent">
          <span className="block text-heading-s tracking-wider">{A.hello}</span>
          <span className="text-label-s">{A.myNameIs}</span>
        </div>
        <label htmlFor="firstName" className="sr-only">
          {A.firstName}
        </label>
        <input
          id="firstName"
          name="firstName"
          autoComplete="given-name"
          defaultValue={v?.firstName}
          maxLength={40}
          aria-invalid={e.firstName ? true : undefined}
          aria-describedby="firstName-hint"
          className="my-2 w-full border-0 border-b-2 border-dashed border-line-subtle bg-transparent px-4 py-2 text-center text-display-l text-ink-brand outline-none focus-visible:border-focus"
        />
        <p
          id="firstName-hint"
          className={
            e.firstName
              ? "px-4 pb-3 text-center text-body-s text-danger"
              : "px-4 pb-3 text-center text-body-s text-ink-muted"
          }
        >
          {e.firstName ?? A.firstNameHint}
        </p>
      </div>

      <div className="flex -rotate-[1.5deg] animate-stick-on rounded-md bg-[#FFE7B8] shadow-[0_3px_10px_rgba(46,10,20,0.12)] [animation-delay:250ms]">
        <span
          aria-hidden="true"
          className="rotate-180 border-l-2 border-dashed border-line-strong px-1.5 py-2 text-[0.64rem] font-extrabold tracking-[0.12em] text-ink-brand [writing-mode:vertical-rl]"
        >
          {A.admitOne}
        </span>
        <div className="flex flex-1 flex-col gap-1 px-3 py-2.5">
          <label htmlFor="dob" className="text-label-s text-ink-muted">
            {A.dob}
          </label>
          <input
            id="dob"
            name="dob"
            type="date"
            autoComplete="bday"
            value={dob}
            onChange={(ev) => setDob(ev.target.value)}
            aria-invalid={e.dob ? true : undefined}
            aria-describedby="dob-hint"
            className="min-h-11 w-full rounded-sm border-0 bg-transparent text-heading-s text-ink outline-none focus-visible:outline-3 focus-visible:outline-focus"
          />
          <p
            id="dob-hint"
            className={e.dob ? "text-body-s text-danger" : "text-body-s text-ink-muted"}
          >
            {e.dob ??
              (age !== null && age >= 18 ? A.ageShown.replace("{age}", String(age)) : A.dobHint)}
          </p>
        </div>
      </div>

      <Stickers
        name="gender"
        legend={A.gender}
        options={[
          ["woman", A.genders.woman],
          ["man", A.genders.man],
        ]}
        defaultValue={v?.gender}
        error={e.gender}
      />
      <Stickers
        name="interestedIn"
        legend={A.interestedIn}
        options={[
          ["women", A.interests.women],
          ["men", A.interests.men],
          ["everyone", A.interests.everyone],
        ]}
        defaultValue={v?.interestedIn}
        error={e.interestedIn}
      />
      <FormError message={state.error} />
      <div className="flex-1" />
      <SubmitButton>{app.onboarding.next}</SubmitButton>
    </form>
  );
}
