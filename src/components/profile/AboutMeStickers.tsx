import app from "@/content/app.json";

const T = app.traits;
const label = (k: string) => T.labels[k as keyof typeof T.labels] ?? k;

/** About me on a profile: height, style and personality as stickers (build is never shown). */
export function AboutMeStickers({
  about,
}: {
  about?: { height?: string; style?: string; personality: string[] };
}) {
  const items = [about?.height, about?.style, ...(about?.personality ?? [])].filter(
    (x): x is string => !!x,
  );
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label-s text-ink-muted" aria-hidden="true">
        {T.aboutMe}
      </span>
      <ul aria-label={T.aboutMe} className="flex flex-wrap gap-2">
        {items.map((k, i) => (
          <li
            key={k}
            className={`rounded-full bg-[#FFE7B8] px-3 py-1.5 text-label-m text-ink shadow-[0_2px_6px_rgba(46,10,20,0.14)] ${i % 2 ? "rotate-1" : "-rotate-1"}`}
          >
            {label(k)}
          </li>
        ))}
      </ul>
    </div>
  );
}
