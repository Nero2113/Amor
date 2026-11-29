"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import app from "@/content/app.json";
import { nearestArea } from "@/lib/location/nearest";
import { joinWaitlist, saveArea } from "@/lib/onboarding/actions";
import { FormError, SubmitButton } from "./SubmitButton";

const R = app.onboarding.steps.area;
/** Pins on the doodle map (percent of the map box). Other areas are in the list below. */
const PINS: Record<string, [number, number]> = {
  Ikeja: [22, 38],
  Yaba: [47, 46],
  Ikorodu: [76, 28],
  "Victoria Island": [34, 82],
  "Lekki Phase 1": [76, 82],
};
const PIN = "M11 25s9-8.5 9-14.5A9 9 0 0 0 2 10.5C2 16.5 11 25 11 25Z";

/** Step 3: tap a pin on the Lagos doodle map (or pick from all areas). */
export function AreaForm({
  areas,
  initialAreaId,
}: {
  areas: { id: number; name: string; lat?: number | null; lng?: number | null }[];
  initialAreaId: number | null;
}) {
  const [state, action] = useActionState(saveArea, {});
  const [wait, waitAction] = useActionState(joinWaitlist, {});
  const [chosen, setChosen] = useState<number | null>(initialAreaId);
  const [elsewhere, setElsewhere] = useState(false);
  const chosenName = areas.find((a) => a.id === chosen)?.name;
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string>();

  /** One reading of the phone's location, matched to the nearest area on the phone itself.
   *  Nothing is sent anywhere: only the chosen area id is saved, as if picked from the list. */
  function locateMe() {
    setLocationNote(undefined);
    if (!("geolocation" in navigator)) return setLocationNote(R.locationDenied);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        const placed = areas.flatMap((a) =>
          a.lat != null && a.lng != null
            ? [{ id: a.id, lat: Number(a.lat), lng: Number(a.lng) }]
            : [],
        );
        const id = nearestArea({ lat: p.coords.latitude, lng: p.coords.longitude }, placed);
        if (id === null) return setLocationNote(R.locationDenied);
        setChosen(id);
      },
      () => {
        setLocating(false);
        setLocationNote(R.locationDenied);
      },
      { enableHighAccuracy: false, maximumAge: 600_000, timeout: 15_000 },
    );
  }

  if (elsewhere)
    return (
      <form action={waitAction} className="flex flex-1 flex-col gap-5">
        <div className="-rotate-1 animate-stick-on rounded-[3px] bg-[#FFE7B8] p-4 shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
          <Input
            label={R.cityLabel}
            name="city"
            autoComplete="address-level2"
            defaultValue={wait.values?.city}
            error={wait.errors?.city}
            placeholder="Ibadan"
          />
        </div>
        <FormError message={wait.error} />
        <Button
          type="button"
          variant="ghost"
          className="self-center"
          onClick={() => setElsewhere(false)}
        >
          {R.backToLagos}
        </Button>
        <div className="flex-1" />
        <SubmitButton>{R.join}</SubmitButton>
      </form>
    );

  return (
    <form action={action} className="flex flex-1 flex-col gap-4">
      <input type="hidden" name="areaId" value={chosen ?? ""} />
      <div
        data-testid="area-map"
        className="relative h-60 rotate-1 animate-drop-in overflow-hidden rounded-md bg-[#FFF8F3] shadow-[0_4px_12px_rgba(46,10,20,0.14)]"
      >
        <svg viewBox="0 0 300 250" className="absolute inset-0 size-full" aria-hidden="true">
          <path d="M0 150 C60 135 110 160 160 150 S250 120 300 135 V250 H0Z" fill="#FFD9CC" />
          <path
            d="M0 150 C60 135 110 160 160 150 S250 120 300 135"
            fill="none"
            stroke="#FF6B4A"
            strokeWidth="2"
            strokeDasharray="5 5"
          />
          <path d="M118 150 L190 140" stroke="#6B1D2F" strokeWidth="3" strokeLinecap="round" />
          <path
            d="M40 60 l6 -12 l6 12 M200 60 l8 -16 l8 16"
            stroke="#A97A6E"
            strokeWidth="1.6"
            fill="none"
          />
        </svg>
        {areas
          .filter((a) => a.name in PINS)
          .map((a) => {
            const [x, y] = PINS[a.name]!;
            const on = chosen === a.id;
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={on}
                onClick={() => setChosen(a.id)}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 p-1 text-[0.7rem] font-bold text-ink focus-visible:outline-3 focus-visible:outline-focus"
              >
                <svg
                  viewBox="0 0 22 26"
                  className={on ? "h-[26px] w-[22px] animate-pin-drop" : "h-[26px] w-[22px]"}
                  aria-hidden="true"
                >
                  <path
                    d={PIN}
                    fill={on ? "#FF6B4A" : "#FFFFFF"}
                    stroke="#6B1D2F"
                    strokeWidth="2"
                  />
                </svg>
                <span className={on ? "rounded-full bg-brand px-1.5 text-on-brand" : ""}>
                  {a.name}
                </span>
              </button>
            );
          })}
      </div>

      <p className="text-center text-body-s text-ink-muted" aria-live="polite">
        {R.yourArea}: <b className="text-ink-brand">{chosenName ?? "…"}</b>
      </p>
      <div className="flex flex-col items-center gap-1">
        <Button type="button" variant="ghost" onClick={locateMe} disabled={locating}>
          {locating ? R.locating : R.useLocation}
        </Button>
        <p className="text-center text-body-s text-ink-muted" role="status">
          {locationNote ?? R.locationPrivacy}
        </p>
      </div>

      <fieldset>
        <legend className="mb-2 text-label-s text-ink-muted">{R.allAreas}</legend>
        <div className="flex flex-wrap gap-2">
          {areas.map((a) => (
            <label key={a.id} className="cursor-pointer">
              <input
                type="radio"
                name="areaPick"
                value={a.id}
                checked={chosen === a.id}
                onChange={() => setChosen(a.id)}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-11 items-center rounded-full border-2 border-dashed border-line-strong bg-surface/70 px-3.5 text-label-s text-ink transition-transform peer-checked:-rotate-2 peer-checked:border-solid peer-checked:border-brand peer-checked:bg-brand peer-checked:text-on-brand peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
                {a.name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <FormError message={state.error} />
      <Button
        type="button"
        variant="ghost"
        className="self-center"
        onClick={() => setElsewhere(true)}
      >
        {R.other}
      </Button>
      <SubmitButton>{app.onboarding.next}</SubmitButton>
    </form>
  );
}
