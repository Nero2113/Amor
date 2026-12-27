import Link from "next/link";
import app from "@/content/app.json";
import { Card } from "./SettingsCards";

const S = app.settings.staff;

/** Every staff page this person may open, in one card: moderators and admins get the moderation
 *  pages (admins also organisers, mixers and cities); admins and venue admins get date spots. */
export function StaffCard({
  staff,
  admin,
  venues,
  index,
}: {
  staff: boolean;
  admin: boolean;
  venues: boolean;
  index: number;
}) {
  const links: [string, string][] = [
    ...(staff
      ? ([
          [S.reports, "/moderation"],
          [S.appeals, "/moderation/appeals"],
          [S.moves, "/moderation/moves"],
          [S.media, "/moderation/media"],
          [S.tastes, "/moderation/tastes"],
        ] as [string, string][])
      : []),
    ...(admin
      ? ([
          [S.organisers, "/moderation/organisers"],
          [S.mixers, "/moderation/mixers"],
          [S.cities, "/moderation/cities"],
          [S.sources, "/moderation/sources"],
        ] as [string, string][])
      : []),
    ...(venues ? ([[S.spots, "/venues"]] as [string, string][]) : []),
  ];
  if (links.length === 0) return null;
  return (
    <Card title={S.title} index={index}>
      <p className="mb-3 text-body-m text-ink-muted">{S.body}</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-11 items-center justify-center rounded-md border border-line bg-surface px-3 text-center text-label-s text-ink hover:bg-app focus-visible:outline-3 focus-visible:outline-focus"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
