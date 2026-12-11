import type { CityId } from "@/lib/cities/types";

const PIN = "M11 25s9-8.5 9-14.5A9 9 0 0 0 2 10.5C2 16.5 11 25 11 25Z";

/** Pins on each city's doodle map (percent of the map box). Other areas are in the list below it. */
export const PINS: Record<CityId, Record<string, [number, number]>> = {
  lagos: {
    Ikeja: [22, 38],
    Yaba: [47, 46],
    Ikorodu: [76, 28],
    "Victoria Island": [34, 82],
    "Lekki Phase 1": [76, 82],
  },
  abuja: {
    Gwarinpa: [20, 26],
    Maitama: [58, 28],
    "Wuse 2": [42, 46],
    Garki: [60, 64],
    Lugbe: [24, 84],
  },
  "port-harcourt": {
    Choba: [12, 22],
    Rumuokoro: [42, 18],
    GRA: [40, 46],
    "Trans-Amadi": [72, 50],
    "Old Port Harcourt Township": [56, 80],
  },
};

/** The hand-drawn background for each city, in the same doodle style. */
function Doodle({ city }: { city: CityId }) {
  const hills = (
    <path
      d="M40 60 l6 -12 l6 12 M200 60 l8 -16 l8 16"
      stroke="#A97A6E"
      strokeWidth="1.6"
      fill="none"
    />
  );
  if (city === "abuja")
    return (
      <>
        {/* Aso Rock, the ring road and the city centre */}
        <path
          d="M228 70 q14 -34 30 -6 q10 -20 22 4 Z"
          fill="#FFD9CC"
          stroke="#A97A6E"
          strokeWidth="1.6"
        />
        <ellipse
          cx="150"
          cy="130"
          rx="105"
          ry="78"
          fill="none"
          stroke="#FF6B4A"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <path
          d="M60 200 L150 130 L250 120"
          stroke="#6B1D2F"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </>
    );
  if (city === "port-harcourt")
    return (
      <>
        {/* The Bonny River and creeks along the south and east */}
        <path d="M0 215 C70 195 120 230 180 210 S260 170 300 185 V250 H0Z" fill="#FFD9CC" />
        <path
          d="M250 0 C240 60 275 110 255 180"
          fill="none"
          stroke="#FF6B4A"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <path
          d="M30 60 L120 110 L215 120"
          stroke="#6B1D2F"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        {hills}
      </>
    );
  return (
    <>
      <path d="M0 150 C60 135 110 160 160 150 S250 120 300 135 V250 H0Z" fill="#FFD9CC" />
      <path
        d="M0 150 C60 135 110 160 160 150 S250 120 300 135"
        fill="none"
        stroke="#FF6B4A"
        strokeWidth="2"
        strokeDasharray="5 5"
      />
      <path d="M118 150 L190 140" stroke="#6B1D2F" strokeWidth="3" strokeLinecap="round" />
      {hills}
    </>
  );
}

/** A city's doodle map with tappable pins for its best-known areas. */
export function CityMap({
  city,
  areas,
  chosen,
  onChoose,
}: {
  city: CityId;
  areas: { id: number; name: string }[];
  chosen: number | null;
  onChoose: (id: number) => void;
}) {
  const pins = PINS[city];
  return (
    <div
      data-testid="area-map"
      data-city={city}
      className="relative h-60 rotate-1 animate-drop-in overflow-hidden rounded-md bg-[#FFF8F3] shadow-[0_4px_12px_rgba(46,10,20,0.14)]"
    >
      <svg viewBox="0 0 300 250" className="absolute inset-0 size-full" aria-hidden="true">
        <Doodle city={city} />
      </svg>
      {areas
        .filter((a) => a.name in pins)
        .map((a) => {
          const [x, y] = pins[a.name]!;
          const on = chosen === a.id;
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(a.id)}
              style={{ left: `${x}%`, top: `${y}%` }}
              className="absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-full flex-col items-center gap-0.5 p-1 text-[0.7rem] font-bold text-ink focus-visible:outline-3 focus-visible:outline-focus"
            >
              <svg
                viewBox="0 0 22 26"
                className={on ? "h-[26px] w-[22px] animate-pin-drop" : "h-[26px] w-[22px]"}
                aria-hidden="true"
              >
                <path d={PIN} fill={on ? "#FF6B4A" : "#FFFFFF"} stroke="#6B1D2F" strokeWidth="2" />
              </svg>
              <span
                className={
                  on
                    ? "max-w-24 rounded-full bg-brand px-1.5 text-center text-on-brand"
                    : "max-w-24 text-center"
                }
              >
                {a.name}
              </span>
            </button>
          );
        })}
    </div>
  );
}
