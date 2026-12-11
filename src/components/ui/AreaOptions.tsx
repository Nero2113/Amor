import { CITY_IDS, CITY_NAMES } from "@/lib/cities/types";

/** The <option>s of an area <select>: grouped by city when the areas carry one, Lagos first. */
export function AreaOptions({ areas }: { areas: { id: number; name: string; cityId?: string }[] }) {
  if (!areas.some((a) => a.cityId))
    return areas.map((a) => (
      <option key={a.id} value={a.id}>
        {a.name}
      </option>
    ));
  return CITY_IDS.map((c) => {
    const inCity = areas.filter((a) => a.cityId === c);
    return (
      inCity.length > 0 && (
        <optgroup key={c} label={CITY_NAMES[c]}>
          {inCity.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </optgroup>
      )
    );
  });
}
