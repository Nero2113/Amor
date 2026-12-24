import { cn } from "@/components/ui/cn";

/**
 * Home hero illustration: a mini scrapbook of an example member (scenery photos, never a
 * real person), the same taped-polaroid style as the app's profile. Read as one image.
 */
const polaroid =
  "absolute animate-drop-in rounded-sm bg-surface p-2 shadow-[0_6px_18px_rgba(46,10,20,0.35)] " +
  "before:absolute before:-top-2.5 before:left-1/2 before:h-4 before:w-14 before:-translate-x-1/2 before:-rotate-3 before:bg-highlight/80 before:content-['']";

export function HeroCollage() {
  return (
    <div
      data-testid="hero-collage"
      role="img"
      aria-label="Example Amor profile: Temi, 27, from Yaba, Lagos. 82% compatible."
      className="relative h-[23rem] w-full lg:h-[26rem]"
    >
      <div
        data-testid="polaroid"
        className={cn(polaroid, "top-6 left-0 w-[70%] -rotate-[4deg] pb-12")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- small static illustration */}
        <img
          src="/samples/lagoon-wide.jpg"
          alt="Illustration: a sunset over the lagoon, with the city skyline"
          className="aspect-[4/5] w-full rounded-[2px] object-cover object-[50%_35%]"
        />
        <p className="absolute right-3 bottom-2 left-3 flex items-baseline justify-between text-ink">
          <span className="text-heading-s">Temi, 27</span>
          <span className="text-body-s text-ink-muted">Yaba, Lagos</span>
        </p>
      </div>
      <div
        data-testid="polaroid"
        className={cn(polaroid, "top-0 right-0 w-[42%] rotate-[7deg] pb-6")}
        style={{ animationDelay: "160ms" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- small static illustration */}
        <img
          src="/samples/palm-tall.jpg"
          alt="Illustration: a palm tree at sunset"
          className="aspect-[3/4] w-full rounded-[2px] object-cover"
        />
      </div>
      <div
        data-testid="sticky-note"
        className="absolute -right-1 -bottom-2 w-[52%] animate-stick-on rotate-[3deg] rounded-[3px] bg-[#FFE7B8] px-4 py-3 text-ink shadow-[0_4px_12px_rgba(46,10,20,0.3)]"
        style={{ animationDelay: "480ms" }}
      >
        <p className="text-label-s text-ink-muted">Jollof, fried rice or ofada?</p>
        <p className="text-label-m">Party jollof. No contest.</p>
      </div>
      <p
        className="absolute top-1 -left-2 animate-pop -rotate-[8deg] rounded-full bg-highlight px-3 py-1 text-label-s text-on-accent shadow-[0_3px_8px_rgba(46,10,20,0.3)]"
        style={{ animationDelay: "700ms" }}
      >
        82% compatible
      </p>
    </div>
  );
}
