import Link from "next/link";
import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { cn } from "@/components/ui/cn";
import app from "@/content/app.json";
import type { Crop } from "@/lib/photos/crop";

const L = app.likes;
const TILTS = ["-rotate-2", "rotate-[1.5deg]", "-rotate-1", "rotate-2"];
export type SentPerson = {
  id: string;
  name: string;
  age: number;
  area?: string;
  note?: string;
  superLike: boolean;
  photo?: { url: string; width: number; height: number; crop: Crop };
};

/** "Sent": the people you've liked who haven't liked you back yet, as polaroids. */
export function SentLikes({ people, failed = false }: { people: SentPerson[]; failed?: boolean }) {
  if (failed)
    return (
      <p role="alert" className="text-body-m text-ink-muted">
        {L.sentFailed}
      </p>
    );
  if (!people.length)
    return (
      <p className="-rotate-1 self-start rounded-[3px] bg-[#FFE7B8] px-5 py-4 text-body-m text-ink shadow-[0_3px_10px_rgba(46,10,20,0.12)]">
        {L.sentEmpty}
      </p>
    );
  return (
    <ul
      data-testid="sent-likes"
      className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4"
    >
      {people.map((p, i) => (
        <li key={p.id}>
          <Link
            href={`/people/${p.id}`}
            className={cn(
              "relative block rounded-[3px] bg-surface p-1.5 pb-3 shadow-[0_3px_10px_rgba(46,10,20,0.16)] transition-transform hover:rotate-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
              TILTS[i % TILTS.length],
            )}
          >
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2px] bg-[linear-gradient(160deg,#FF9A6B,#8A3346)]">
              {p.photo && (
                <CroppedPhoto
                  src={p.photo.url}
                  alt=""
                  width={p.photo.width}
                  height={p.photo.height}
                  crop={p.photo.crop}
                />
              )}
              {p.superLike && (
                <span className="absolute top-1.5 left-1.5 rounded-full bg-highlight px-2 py-0.5 text-label-s text-on-accent shadow">
                  {L.sentSuper}
                </span>
              )}
            </div>
            <span className="mt-2 block px-1 text-label-m text-ink">
              {p.name}, {p.age}
            </span>
            {p.area && <span className="block px-1 text-body-s text-ink-muted">{p.area}</span>}
            {p.note && (
              <span className="mt-1 block rotate-1 rounded-[2px] bg-[#FFD9CC] px-2 py-1 text-body-s text-ink">
                {L.sentNote.replace("{note}", p.note)}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
