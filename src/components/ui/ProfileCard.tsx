import { Badge } from "./Badge";
import { cn } from "./cn";
import { SunsetPattern } from "./SunsetPattern";

/** Figma: Design system › ProfileCard. The Discover deck card. */
export function ProfileCard({
  name,
  age,
  area,
  compatibility,
  isYourType = false,
  topPick = false,
  photoUrl,
  className,
}: {
  name: string;
  age: number;
  area: string;
  compatibility?: number;
  isYourType?: boolean;
  topPick?: boolean;
  photoUrl?: string;
  className?: string;
}) {
  const title = `${name}, ${age}`;
  return (
    <article
      aria-label={title}
      className={cn(
        "relative aspect-[342/480] w-full max-w-[342px] overflow-hidden rounded-lg bg-brand",
        className,
      )}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- user photos come from signed storage URLs
        <img src={photoUrl} alt={name} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <SunsetPattern className="absolute inset-0 h-full w-full" />
      )}
      {topPick && (
        <Badge tone="compat" className="absolute top-4 left-4">
          Top pick
        </Badge>
      )}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-gradient-to-b from-transparent via-[rgb(46_10_20/0.92)] via-45% to-[rgb(46_10_20/0.92)] px-4 pt-6 pb-4 text-on-brand">
        <h3 className="text-heading-l">{title}</h3>
        <p className="text-body-m">{area}</p>
        <div className="flex flex-wrap gap-1.5 pt-2">
          {compatibility !== undefined && <Badge tone="compat">{compatibility}% compatible</Badge>}
          <Badge tone="verified">✓ Verified</Badge>
          {isYourType && <Badge tone="type">Your type</Badge>}
        </div>
      </div>
    </article>
  );
}
