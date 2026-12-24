import { Button } from "@/components/ui/Button";
import app from "@/content/app.json";

const C = app.plus.profileCard;

/** On Profile, for members without Plus: what Amor Plus adds, and a way there. */
export function PlusProfileCard() {
  return (
    <section
      aria-labelledby="plus-profile-title"
      className="flex w-full max-w-[36rem] rotate-[0.4deg] flex-col gap-2 self-center rounded-[4px] bg-brand px-5 py-4 text-on-brand shadow-[0_3px_10px_rgba(46,10,20,0.18)]"
    >
      <h2 id="plus-profile-title" className="text-heading-s">
        ✨ {C.title}
      </h2>
      <p className="text-body-s">{C.body}</p>
      <Button href="/plus?from=profile" variant="gold" className="self-start">
        {C.cta}
      </Button>
    </section>
  );
}
