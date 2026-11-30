import { CroppedPhoto } from "@/components/photos/CroppedPhoto";
import { cn } from "@/components/ui/cn";
import type { MatchPhoto } from "@/lib/matches/data";

/** A small taped polaroid of someone's main photo (a sunset when there's none). */
export function Avatar({ photo, className }: { photo?: MatchPhoto; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-[3px] border-[3px] border-white bg-[linear-gradient(160deg,#FF9A6B_0%,#E0482B_38%,#8A3346_72%,#2E0A14_100%)] shadow-[0_2px_6px_rgba(46,10,20,0.2)]",
        className ?? "size-12",
      )}
    >
      {photo && (
        <CroppedPhoto
          src={photo.url}
          alt=""
          width={photo.width}
          height={photo.height}
          crop={photo.crop}
        />
      )}
    </span>
  );
}
