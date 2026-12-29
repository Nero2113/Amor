"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import app from "@/content/app.json";
import { CITY_IDS, CITY_NAMES, type CityId } from "@/lib/cities/types";
import { nearestArea } from "@/lib/location/nearest";
import { joinWaitlist, saveArea } from "@/lib/onboarding/actions";
import { CityMap } from "./maps/CityMap";
import { FormError, SubmitButton } from "./SubmitButton";

const R = app.onboarding.steps.area;
/** Lower-case, no accents or punctuation: "Lekki Phase-1" matches "lekki phase 1". */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export type AreaOption = {
  id: number;
  name: string;
  cityId: CityId;
  lat?: number | null;
  lng?: number | null;
};

/** Step 3: choose your city, then tap a pin on its doodle map (or pick from all its areas). */
export function AreaForm({
  areas,
  initialCity = "lagos",
  initialAreaId,
  startElsewhere = false,
  save = saveArea,
  allowElsewhere = true,
  cities = CITY_IDS,
}: {
  areas: AreaOption[];
  initialCity?: CityId;
  initialAreaId: number | null;
  /** Design previews: open on "Somewhere else". */
  startElsewhere?: boolean;
  /** Where the choice is saved: onboarding's step by default; "pick your area" for waitlisted members. */
  save?: typeof saveArea;
  /** Offer "Somewhere else" (not when someone is leaving the waitlist for an Amor city). */
  allowElsewhere?: boolean;
  /** The cities offered (someone leaving the waitlist: the one they typed, and open ones). */
  cities?: readonly CityId[];
}) {
  const [state, action] = useActionState(save, {});
  const [wait, waitAction] = useActionState(joinWaitlist, {});
  const [city, setCity] = useState<CityId>(
    areas.find((a) => a.id === initialAreaId)?.cityId ?? initialCity,
  );
  const [chosen, setChosen] = useState<number | null>(initialAreaId);
  const [elsewhere, setElsewhere] = useState(startElsewhere);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string>();
  const [query, setQuery] = useState("");
  const inCity = areas.filter((a) => a.cityId === city);
  const q = fold(query);
  const shown = q ? inCity.filter((a) => fold(a.name).includes(q) || a.id === chosen) : inCity;
  const chosenName = inCity.find((a) => a.id === chosen)?.name;

  // Typed "Abuja", "FCT", "PH"…: that's an Amor city, so show its map instead of the waitlist
  // (adjusted while rendering, once per answer from the server).
  const matched = wait.matchedCity;
  const [seen, setSeen] = useState(wait);
  if (seen !== wait) {
    setSeen(wait);
    if (matched) {
      setCity(matched);
      setChosen(null);
      setElsewhere(false);
    }
  }

  function pickCity(c: CityId) {
    setCity(c);
    setQuery("");
    if (!areas.some((a) => a.id === chosen && a.cityId === c)) setChosen(null);
  }

  /** One reading of the phone's location, matched to the nearest area (in any Amor city) on the phone
   *  itself. Nothing is sent anywhere: only the chosen area id is saved, as if picked from the list. */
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
        const area = areas.find((a) => a.id === id);
        if (!area) return setLocationNote(R.locationDenied);
        setCity(area.cityId);
        setChosen(area.id);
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
          {R.backToCities}
        </Button>
        <div className="flex-1" />
        <SubmitButton>{R.join}</SubmitButton>
      </form>
    );

  return (
    <form action={action} className="flex flex-1 flex-col gap-4">
      <input type="hidden" name="cityId" value={city} />
      <input type="hidden" name="areaId" value={chosen ?? ""} />
      <fieldset>
        <legend className="sr-only">{R.city}</legend>
        <div className="flex flex-wrap justify-center gap-2">
          {cities.map((c) => (
            <label key={c} className="cursor-pointer">
              <input
                type="radio"
                name="cityPick"
                value={c}
                checked={city === c}
                onChange={() => pickCity(c)}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-11 items-center rounded-[3px] bg-surface px-4 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.12)] transition-transform peer-checked:-rotate-2 peer-checked:bg-highlight peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
                {CITY_NAMES[c]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {matched && (
        <p className="text-center text-body-s text-ink-muted" role="status">
          {R.matched.replace("{city}", CITY_NAMES[matched])}
        </p>
      )}

      <CityMap key={city} city={city} areas={inCity} chosen={chosen} onChoose={setChosen} />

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

      <label className="flex flex-col gap-1 text-label-s text-ink-muted">
        {R.search.replace("{city}", CITY_NAMES[city])}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={R.searchPlaceholder}
          autoComplete="off"
          enterKeyHint="search"
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          className="min-h-11 rounded-[3px] border-2 border-line-strong bg-surface px-3 text-body-m text-ink placeholder:text-ink-muted"
        />
      </label>
      <fieldset>
        <legend className="mb-2 text-label-s text-ink-muted">
          {R.allAreas.replace("{city}", CITY_NAMES[city])}
        </legend>
        {shown.length === 0 && (
          <p role="status" className="text-body-s text-ink-muted">
            {R.noMatch}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {shown.map((a) => (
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
      {allowElsewhere && (
        <Button
          type="button"
          variant="ghost"
          className="self-center"
          onClick={() => setElsewhere(true)}
        >
          {R.other}
        </Button>
      )}
      <SubmitButton>{app.onboarding.next}</SubmitButton>
    </form>
  );
}
