"use client";

import { useState, useSyncExternalStore } from "react";
import app from "@/content/app.json";
import {
  applyStyle,
  applyTheme,
  readStyle,
  readTheme,
  type Style,
  type Theme,
} from "@/components/ui/theme";

const A = app.settings.appearance;
const OPTIONS: { value: Theme; label: string; swatch: string }[] = [
  {
    value: "light",
    label: A.light,
    swatch: "bg-[linear-gradient(135deg,#FFEDE4_50%,#6B1D2F_50%)]",
  },
  { value: "dark", label: A.dark, swatch: "bg-[linear-gradient(135deg,#1c0c12_50%,#f3a3b5_50%)]" },
  {
    value: "system",
    label: A.system,
    swatch: "bg-[linear-gradient(135deg,#FFEDE4_50%,#1c0c12_50%)]",
  },
];

const STYLES: { value: Style; label: string; swatch: string }[] = [
  {
    value: "playful",
    label: A.playful,
    swatch: "bg-[linear-gradient(135deg,#FFEDE4_50%,#FF6B4A_50%)]",
  },
  {
    value: "lounge",
    label: A.lounge,
    swatch: "bg-[linear-gradient(135deg,#0B0407_50%,#D9B26A_50%)]",
  },
];

const noop = () => () => {};

/** Style (Playful or Night lounge) and Light, Dark or Match my phone, kept on this device. */
export function AppearanceCard() {
  const saved = useSyncExternalStore(noop, readTheme, () => null);
  const [picked, setPicked] = useState<Theme | null>(null);
  const current = picked ?? saved;
  const savedStyle = useSyncExternalStore(noop, readStyle, () => null);
  const [pickedStyle, setPickedStyle] = useState<Style | null>(null);
  const style = pickedStyle ?? savedStyle;
  return (
    <section
      aria-labelledby="appearance-title"
      className="flex flex-col gap-3 rounded-[4px] bg-surface p-4 shadow-[0_2px_8px_rgba(46,10,20,0.1)]"
    >
      <h2 id="appearance-title" className="text-heading-s text-ink">
        {A.title}
      </h2>
      <p className="text-body-s text-ink-muted">{A.body}</p>
      <h3 id="appearance-style" className="text-label-m text-ink">
        {A.style}
      </h3>
      <div role="radiogroup" aria-labelledby="appearance-style" className="grid grid-cols-2 gap-2">
        {STYLES.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 cursor-pointer flex-col items-center gap-2 rounded-[4px] border-2 border-line-subtle p-2 text-center text-label-s text-ink has-checked:border-ink-brand has-focus-visible:outline-3 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name="appearance-style"
              value={o.value}
              checked={style === o.value}
              onChange={() => {
                setPickedStyle(o.value);
                applyStyle(o.value);
              }}
              className="sr-only"
            />
            <span aria-hidden="true" className={`size-10 rounded-full shadow-inner ${o.swatch}`} />
            {o.label}
          </label>
        ))}
      </div>
      {style === "lounge" ? (
        <p className="text-body-s text-ink-muted">{A.loungeNote}</p>
      ) : (
        <div
          role="radiogroup"
          aria-labelledby="appearance-title"
          className="grid grid-cols-3 gap-2"
        >
          {OPTIONS.map((o) => (
            <label
              key={o.value}
              className="flex min-h-11 cursor-pointer flex-col items-center gap-2 rounded-[4px] border-2 border-line-subtle p-2 text-center text-label-s text-ink has-checked:border-ink-brand has-focus-visible:outline-3 has-focus-visible:outline-focus"
            >
              <input
                type="radio"
                name="appearance"
                value={o.value}
                checked={current === o.value}
                onChange={() => {
                  setPicked(o.value);
                  applyTheme(o.value);
                }}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`size-10 rounded-full shadow-inner ${o.swatch}`}
              />
              {o.label}
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
