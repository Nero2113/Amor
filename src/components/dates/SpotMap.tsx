"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Spot } from "@/lib/dates/types";
import { SpotDoodle } from "./SpotDoodle";

export type MapArea = { name: string; lat: number; lng: number };
type Point = { x: number; y: number };

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const TILTS = [-6, 4, -3, 5];

/**
 * Design: the date-spot map. Pins are the spots' own doodle stamps; each person's neighbourhood
 * is a soft circle with its name. Never a person, never anyone's location. The pins are drawn by
 * Amor over the map, so they still show if the map tiles can't load.
 */
export function SpotMap({
  spots,
  areas,
  chosen,
  onChoose,
}: {
  spots: Spot[];
  areas: MapArea[];
  chosen: string | null;
  onChoose: (spot: Spot) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [project, setProject] = useState<((lat: number, lng: number) => Point) | null>(null);
  const [, redraw] = useState(0);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);

  const bounds = useMemo(() => {
    const all = [...spots.map((s) => [s.lat, s.lng]), ...areas.map((a) => [a.lat, a.lng])];
    if (!all.length) return null;
    const lats = all.map((p) => p[0]!);
    const lngs = all.map((p) => p[1]!);
    return {
      s: Math.min(...lats),
      n: Math.max(...lats),
      w: Math.min(...lngs),
      e: Math.max(...lngs),
    };
  }, [spots, areas]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // The map is made while the plan sheet is still opening (no size yet): whenever its box
    // changes size, tell the map, or it stays blank.
    const ro = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
      mapRef.current?.resize();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The real map, when the browser and the tiles allow it.
  useEffect(() => {
    if (!canvas.current || !bounds) return;
    let map: import("maplibre-gl").Map | undefined;
    let gone = false;
    import("maplibre-gl")
      .then(({ default: maplibregl }) => {
        if (gone || !canvas.current) return;
        map = new maplibregl.Map({
          container: canvas.current,
          style: STYLE,
          bounds: [
            [bounds.w, bounds.s],
            [bounds.e, bounds.n],
          ],
          fitBoundsOptions: { padding: 48 },
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
        });
        const m = map;
        mapRef.current = m;
        m.on("load", () => m.resize());
        const tick = () => redraw((n) => n + 1);
        m.on("move", tick);
        m.on("resize", tick);
        setProject(() => (lat: number, lng: number) => m.project([lng, lat]));
      })
      .catch(() => {}); // no WebGL: the drawn pins below still work
    return () => {
      gone = true;
      mapRef.current = null;
      map?.remove();
    };
  }, [bounds]);

  // Without the map: place pins by their position inside the spots' bounds.
  const place = (lat: number, lng: number): Point => {
    if (project) return project(lat, lng);
    if (!bounds) return { x: 0, y: 0 };
    const pad = 64;
    const fx = bounds.e === bounds.w ? 0.5 : (lng - bounds.w) / (bounds.e - bounds.w);
    const fy = bounds.n === bounds.s ? 0.5 : (bounds.n - lat) / (bounds.n - bounds.s);
    return {
      x: pad + fx * Math.max(0, size.w - 2 * pad),
      y: pad + fy * Math.max(0, size.h - 2 * pad),
    };
  };

  return (
    <figure className="flex flex-col gap-2">
      <div
        ref={box}
        data-testid="spot-map"
        className="relative h-[min(60dvh,26rem)] overflow-hidden rounded-[6px] border-2 border-dashed border-line bg-[#FBE3D6] shadow-inner"
      >
        <div ref={canvas} className="absolute inset-0" aria-hidden="true" />
        {areas.map((a) => {
          const p = place(a.lat, a.lng);
          return (
            <div
              key={a.name}
              className="pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-brand/15 ring-2 ring-ink-brand/30"
              style={{ left: p.x, top: p.y }}
            >
              <span
                data-testid="area-label"
                className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-full bg-surface/90 px-2 text-label-s whitespace-nowrap text-ink shadow-[0_1px_3px_rgba(46,10,20,0.15)]"
              >
                {a.name}
              </span>
            </div>
          );
        })}
        {spots.map((s, i) => {
          const p = place(s.lat, s.lng);
          const picked = s.id === chosen;
          return (
            <button
              key={s.id}
              type="button"
              data-testid="spot-pin"
              data-lat={s.lat}
              data-lng={s.lng}
              aria-label={s.name}
              aria-pressed={picked}
              onClick={() => onChoose(s)}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-full rounded-[4px] p-0.5 transition-transform focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
                picked ? "z-10 scale-125 bg-ink-brand" : "bg-transparent hover:scale-110",
              )}
              style={{ left: p.x, top: p.y }}
            >
              <SpotDoodle kind={s.kind} tilt={TILTS[i % TILTS.length]} className="size-10" />
            </button>
          );
        })}
      </div>
      <figcaption className="text-label-s text-ink-muted">{app.dates.mapCredit}</figcaption>
    </figure>
  );
}
